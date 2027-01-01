const ACCEPTED_STATUS = 200;

export function isSocketReplyAccepted(reply: { readonly statusCode: number }): boolean {
  return reply.statusCode === ACCEPTED_STATUS;
}
