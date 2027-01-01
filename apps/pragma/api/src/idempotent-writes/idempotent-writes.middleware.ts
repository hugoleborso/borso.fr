import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { SESSION_COOKIE_NAME } from '../auth/account-handling.adapter';
import { readSessionMemberId } from '../auth/credentials.service';
import { rememberMemberId } from '../auth/member-session.middleware';
import { hashTokenHex } from '@borso/shared/crypto/token-hash';
import { addWideEventFields } from '@borso/shared/observability/wide-event';
import {
  describeRequest,
  describeVisitor,
  describeWait,
  selectSentKey,
  type WriteAnswer,
  type WriteOwner,
} from './idempotent-writes.core';
import { idempotencyKeySchema } from './idempotent-writes.schema';
import { claimWrite, settleWrite } from './idempotent-writes.service';

const CONTENT_TYPE_HEADER = 'content-type';
const VISITOR_TOKEN_HEADERS = [
  PRAGMA_REQUEST_HEADERS.ballotToken,
  PRAGMA_REQUEST_HEADERS.registrationToken,
];

async function readSignedInMemberId(context: Context): Promise<string | null> {
  if (getCookie(context, SESSION_COOKIE_NAME) === undefined) return null;
  const memberId = await readSessionMemberId(context.req.raw.headers);
  if (memberId !== null) rememberMemberId(context, memberId);
  return memberId;
}

async function readWriteOwner(context: Context): Promise<WriteOwner | null> {
  const memberId = await readSignedInMemberId(context);
  if (memberId !== null) return { memberId, visitorFingerprint: null };
  const visitor = describeVisitor(VISITOR_TOKEN_HEADERS.map((name) => context.req.header(name)));
  return visitor === null ? null : { memberId: null, visitorFingerprint: hashTokenHex(visitor) };
}

async function fingerprintRequest(context: Context): Promise<string> {
  const { pathname, search } = new URL(context.req.url);
  // eslint-disable-next-line borso/request-schema-in-schema-file -- the text is hashed and never read, and the route behind checks it
  const body = await context.req.text();
  return hashTokenHex(
    describeRequest({ method: context.req.method, target: `${pathname}${search}`, body }),
  );
}

function replayAnswer(answer: WriteAnswer): Response {
  const headers = new Headers();
  if (answer.contentType !== null) headers.set(CONTENT_TYPE_HEADER, answer.contentType);
  return new Response(answer.body, { status: answer.status, headers });
}

async function readAnswer(response: Response): Promise<WriteAnswer> {
  return {
    status: response.status,
    contentType: response.headers.get(CONTENT_TYPE_HEADER),
    body: response.body === null ? null : await response.clone().text(),
  };
}

/**
 * @Blueprint middleware-idempotent-write
 * @BlueprintName Middleware Answering A Repeated Write Once
 * @BlueprintUsage Use in front of the slices of an API whose client sends the same write again when an answer is lost.
 * @BlueprintDescription Mounted outside whatever announces a write, so a replayed answer announces nothing. It claims the key of the request before the handler runs and stores the answer after, and a request without the header passes untouched. The key belongs to the member of the session, or to the visitor whose token the request carries, never to the key alone: any other sender, or the same sender with another body, gets one refusal that says nothing of the first. A request that names neither passes unclaimed and meets the gate of its own route. A refusal that may pass, such as a rate limit or a server error, releases the claim instead of being stored. The member it resolves is left on the context, so the session gate behind it does not read the session again.
 */
export function buildIdempotentWriteGate(clock: () => Date = () => new Date()): MiddlewareHandler {
  return async (context, next) => {
    const sentKey = selectSentKey({
      key: context.req.header(PRAGMA_REQUEST_HEADERS.idempotencyKey),
      method: context.req.method,
      path: context.req.path,
    });
    if (sentKey === null) {
      await next();
      return;
    }
    const key = idempotencyKeySchema.safeParse(sentKey);
    if (!key.success) return context.json({ error: 'idempotency-key-invalid' }, 400);
    addWideEventFields(
      describeWait({
        waitedMilliseconds: context.req.header(PRAGMA_REQUEST_HEADERS.waitedMilliseconds),
        tries: context.req.header(PRAGMA_REQUEST_HEADERS.tries),
      }),
    );
    const owner = await readWriteOwner(context);
    if (owner === null) {
      await next();
      return;
    }
    const claim = {
      ...owner,
      key: key.data,
      requestFingerprint: await fingerprintRequest(context),
      createdAt: clock(),
    };
    const outcome = await claimWrite(claim);
    addWideEventFields({ 'idempotent_write.outcome': outcome.kind });
    if (outcome.kind === 'answered') return replayAnswer(outcome.answer);
    if (outcome.kind === 'key-reused') {
      return context.json({ error: 'idempotency-key-reused' }, 422);
    }
    if (outcome.kind === 'in-progress') return context.json({ error: 'write-in-progress' }, 503);
    await next();
    await settleWrite(claim, await readAnswer(context.res), clock());
    return;
  };
}
