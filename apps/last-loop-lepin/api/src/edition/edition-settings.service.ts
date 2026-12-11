import { listEveryOrganiserEmail } from './edition-settings.repository';

// @FollowsBlueprint service-read-model
export async function listOrganiserEmails(): Promise<readonly string[]> {
  return listEveryOrganiserEmail();
}
