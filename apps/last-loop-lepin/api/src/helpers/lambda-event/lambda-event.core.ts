import { z } from 'zod';

export const REGISTRATION_SWEEP_JOB = 'registration-sweep';

const registrationSweepEventSchema = z.object({ job: z.literal(REGISTRATION_SWEEP_JOB) }).strict();

export type RegistrationSweepEvent = z.infer<typeof registrationSweepEventSchema>;

// @FollowsBlueprint core-parse-untrusted
export function isRegistrationSweepEvent(event: unknown): event is RegistrationSweepEvent {
  return registrationSweepEventSchema.safeParse(event).success;
}
