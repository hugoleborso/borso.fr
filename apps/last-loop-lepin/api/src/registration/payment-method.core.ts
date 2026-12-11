export type PaymentMethod = 'transfer';

export const DEFAULT_PAYMENT_METHOD: PaymentMethod = 'transfer';

export interface PaymentInstructions {
  readonly method: PaymentMethod;
  readonly amountCents: number;
  readonly iban: string;
  readonly reference: string;
  readonly weroHandle: string | null;
  readonly deadline: string;
}

export interface PayeeSettings {
  readonly payeeIban: string | null;
  readonly weroHandle: string | null;
}

export interface PaymentDue {
  readonly amountCents: number;
  readonly reference: string;
  readonly deadline: Date;
}

const INSTRUCTIONS_BY_METHOD = {
  transfer: (payee: PayeeSettings, due: PaymentDue): PaymentInstructions | null =>
    payee.payeeIban === null
      ? null
      : {
          method: 'transfer',
          amountCents: due.amountCents,
          iban: payee.payeeIban,
          reference: due.reference,
          weroHandle: payee.weroHandle,
          deadline: due.deadline.toISOString(),
        },
} as const satisfies Readonly<
  Record<PaymentMethod, (payee: PayeeSettings, due: PaymentDue) => PaymentInstructions | null>
>;

// @FollowsBlueprint core-lookup-table
export function buildPaymentInstructions(
  method: PaymentMethod,
  payee: PayeeSettings,
  due: PaymentDue,
): PaymentInstructions | null {
  return INSTRUCTIONS_BY_METHOD[method](payee, due);
}
