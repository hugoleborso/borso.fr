import { createListeners } from './listeners.utils';
import { isCutByNetwork } from './needs-network.utils';

const changes = createListeners<null>();
const standingCuts = new Set<unknown>();
let answerCount = 0;
let ticketCut: unknown = null;

export const onServerSilenceChange = changes.add;

// @FollowsBlueprint external-store-module
export async function noteWhetherAnswered<Answer>(ask: () => Promise<Answer>): Promise<Answer> {
  const countAtDeparture = answerCount;
  try {
    const answer = await ask();
    answerCount += 1;
    standingCuts.clear();
    changes.emit(null);
    return answer;
  } catch (error) {
    const isUnanswered = isCutByNetwork(error) && countAtDeparture === answerCount;
    if (isUnanswered) standingCuts.add(error);
    throw error;
  }
}

export function isServerSilentSince(error: unknown): boolean {
  return standingCuts.has(error);
}

export function noteTicketCut(error: unknown): void {
  ticketCut = error;
  changes.emit(null);
}

export function readTicketCut(): unknown {
  return ticketCut;
}
