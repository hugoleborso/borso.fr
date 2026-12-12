import type { PaymentMethodDto, RegistrationDto } from '../../lib/race.types';

export interface Receipt {
  readonly editionName: string;
  readonly holderName: string;
  readonly bibLabel: string | null;
  readonly amountCents: number;
  readonly paymentReference: string;
  readonly paymentMethod: PaymentMethodDto;
  readonly paidAt: string;
}

// @FollowsBlueprint core-view-projection
export function buildReceipt(
  registration: RegistrationDto,
  editionName: string,
  accountName: string,
): Receipt | null {
  const { amountDueCents, paidAt } = registration;
  if (registration.paymentStatus !== 'paid' || amountDueCents === null || paidAt === null) {
    return null;
  }
  return {
    editionName,
    holderName: registration.team?.name ?? accountName,
    bibLabel: registration.bibLabel,
    amountCents: amountDueCents,
    paymentReference: registration.paymentReference,
    paymentMethod: registration.paymentMethod,
    paidAt,
  };
}
