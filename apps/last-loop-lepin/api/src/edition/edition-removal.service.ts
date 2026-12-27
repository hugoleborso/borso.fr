import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { clearEditionPassagesWithin } from '../passage/passage.service';
import { clearEditionPunchHistoryWithin } from '../punch/punch.service';
import { clearEditionRoster } from '../runner/runner.service';
import { didDeleteEditionInSetup, runInOneTransaction } from './edition.repository';
import { EditionNotInSetupError, getEdition } from './edition.service';

// @FollowsBlueprint service-orchestration
export async function removeSetupEdition(slug: string): Promise<void> {
  const existing = await getEdition(slug);
  if (existing.status !== 'setup') throw new EditionNotInSetupError(slug);
  addWideEventFields({ 'edition.removed_slug': slug });
  await runInOneTransaction(async (executor) => {
    if (!(await didDeleteEditionInSetup(executor, slug))) throw new EditionNotInSetupError(slug);
    await clearEditionRoster(executor, slug);
    await clearEditionPassagesWithin(executor, slug);
    await clearEditionPunchHistoryWithin(executor, slug);
  });
}
