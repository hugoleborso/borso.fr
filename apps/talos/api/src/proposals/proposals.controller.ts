import { Hono } from 'hono';
import { requireSession } from '../auth/session.middleware';
import {
  proposalDecisionValidator,
  proposalSlugValidator,
  proposalStatusQueryValidator,
} from './proposals.schema';
import { cancelProposalDecision, decideProposal, listNamedProposals } from './proposals.service';

// @FollowsBlueprint controller-guarded-router
export function buildProposalsRouter() {
  return new Hono()
    .use('*', requireSession)
    .get('/', proposalStatusQueryValidator, async (context) =>
      context.json(await listNamedProposals(context.req.valid('query').status)),
    )
    .post('/:slug/decision', proposalSlugValidator, proposalDecisionValidator, async (context) => {
      const { decision, option, comment } = context.req.valid('json');
      const proposal = await decideProposal({
        slug: context.req.valid('param').slug,
        decision,
        option,
        comment,
        now: new Date(),
      });
      return context.json(proposal);
    })
    .delete('/:slug/decision', proposalSlugValidator, async (context) => {
      const proposal = await cancelProposalDecision({
        slug: context.req.valid('param').slug,
        now: new Date(),
      });
      return context.json(proposal);
    });
}
