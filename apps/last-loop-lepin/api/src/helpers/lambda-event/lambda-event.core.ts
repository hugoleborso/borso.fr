import { z } from 'zod';

export const REGISTRATION_SWEEP_JOB = 'registration-sweep';

export const REGISTRATION_SWEEP_INTERVAL_MINUTES = 1;

const registrationSweepEventSchema = z.object({ job: z.literal(REGISTRATION_SWEEP_JOB) }).strict();

export type RegistrationSweepEvent = z.infer<typeof registrationSweepEventSchema>;

// @FollowsBlueprint core-parse-untrusted
export function isRegistrationSweepEvent(event: unknown): event is RegistrationSweepEvent {
  return registrationSweepEventSchema.safeParse(event).success;
}
