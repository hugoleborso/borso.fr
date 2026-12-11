import type { PushDeliveryOutcome } from '@borso/shared/notifications/web-push-outcome';

export const PUSH_KINDS = [
  'shotgun-opened',
  'seat-won',
  'payment-reminder',
  'bib-confirmed',
  'station-passage',
  'loop-finished',
] as const;

export type PushKind = (typeof PUSH_KINDS)[number];

export const PUSH_LOCALES = ['fr', 'en'] as const;

export type PushLocale = (typeof PUSH_LOCALES)[number];

export interface ShotgunOpenedMessage {
  readonly kind: 'shotgun-opened';
  readonly editionSlug: string;
  readonly editionName: string;
}

export interface SeatWonMessage {
  readonly kind: 'seat-won';
  readonly requestId: string;
  readonly deadline: Date;
}

export interface PaymentReminderMessage {
  readonly kind: 'payment-reminder';
  readonly requestId: string;
  readonly deadline: Date;
  readonly paymentReference: string;
}

export interface BibConfirmedMessage {
  readonly kind: 'bib-confirmed';
  readonly requestId: string;
  readonly paidAt: Date;
  readonly bibLabel: string;
}

export interface StationPassageMessage {
  readonly kind: 'station-passage';
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly runnerName: string;
  readonly stationId: string;
  readonly stationName: string;
  readonly loopIndex: number;
  readonly passedAt: Date;
}

export interface LoopFinishedMessage {
  readonly kind: 'loop-finished';
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly runnerName: string;
  readonly loopIndex: number;
  readonly finishedAt: Date;
}

export type PushMessage =
  | ShotgunOpenedMessage
  | SeatWonMessage
  | PaymentReminderMessage
  | BibConfirmedMessage
  | StationPassageMessage
  | LoopFinishedMessage;

export interface NotificationPayload {
  readonly title: string;
  readonly body: string;
  readonly url: string;
  readonly tag: string;
}

export interface DeliveryKey {
  readonly kind: PushKind;
  readonly subjectKey: string;
}

export interface PushFailureReport {
  readonly host: string;
  readonly statusCode: number | null;
}

interface PushText {
  readonly title: string;
  readonly body: string;
}

interface MomentFormatter {
  readonly dayAndTime: (moment: Date) => string;
  readonly timeOfDay: (moment: Date) => string;
}

interface PushTexts {
  readonly 'shotgun-opened': (message: ShotgunOpenedMessage) => PushText;
  readonly 'seat-won': (message: SeatWonMessage, format: MomentFormatter) => PushText;
  readonly 'payment-reminder': (
    message: PaymentReminderMessage,
    format: MomentFormatter,
  ) => PushText;
  readonly 'bib-confirmed': (message: BibConfirmedMessage) => PushText;
  readonly 'station-passage': (message: StationPassageMessage, format: MomentFormatter) => PushText;
  readonly 'loop-finished': (message: LoopFinishedMessage, format: MomentFormatter) => PushText;
}

const RACE_TIME_ZONE = 'Europe/Paris';

export const SHOTGUN_OPENING_PUSH_WINDOW_MILLISECONDS = 60 * 60 * 1_000;

const INTL_LOCALE_BY_PUSH_LOCALE: Readonly<Record<PushLocale, string>> = {
  fr: 'fr-FR',
  en: 'en-GB',
};

const TEXTS_BY_LOCALE: Readonly<Record<PushLocale, PushTexts>> = {
  fr: {
    'shotgun-opened': (message) => ({
      title: 'Le shotgun est ouvert',
      body: `Les dossards de ${message.editionName} sont ouverts. Clique sur Mon dossard.`,
    }),
    'seat-won': (message, format) => ({
      title: 'Tu as une place',
      body: `Paie ton dossard avant ${format.dayAndTime(message.deadline)}.`,
    }),
    'payment-reminder': (message, format) => ({
      title: 'Plus que 24 h pour payer',
      body: `Ta place expire ${format.dayAndTime(message.deadline)}. Référence du virement ${message.paymentReference}.`,
    }),
    'bib-confirmed': (message) => ({
      title: 'Dossard confirmé',
      body: `Ton dossard ${message.bibLabel} est confirmé. Rendez-vous sur la ligne de départ.`,
    }),
    'station-passage': (message, format) => ({
      title: `${message.runnerName} à ${message.stationName}`,
      body: `Boucle ${message.loopIndex}, passage à ${format.timeOfDay(message.passedAt)}.`,
    }),
    'loop-finished': (message, format) => ({
      title: `${message.runnerName} a bouclé`,
      body: `Boucle ${message.loopIndex} terminée à ${format.timeOfDay(message.finishedAt)}.`,
    }),
  },
  en: {
    'shotgun-opened': (message) => ({
      title: 'The shotgun is open',
      body: `Bibs for ${message.editionName} are open. Tap My bib.`,
    }),
    'seat-won': (message, format) => ({
      title: 'You have a place',
      body: `Pay for your bib before ${format.dayAndTime(message.deadline)}.`,
    }),
    'payment-reminder': (message, format) => ({
      title: '24 hours left to pay',
      body: `Your place expires ${format.dayAndTime(message.deadline)}. Transfer reference ${message.paymentReference}.`,
    }),
    'bib-confirmed': (message) => ({
      title: 'Bib confirmed',
      body: `Your bib ${message.bibLabel} is confirmed. See you on the start line.`,
    }),
    'station-passage': (message, format) => ({
      title: `${message.runnerName} at ${message.stationName}`,
      body: `Loop ${message.loopIndex}, passed at ${format.timeOfDay(message.passedAt)}.`,
    }),
    'loop-finished': (message, format) => ({
      title: `${message.runnerName} finished a loop`,
      body: `Loop ${message.loopIndex} finished at ${format.timeOfDay(message.finishedAt)}.`,
    }),
  },
};

function buildMomentFormatter(locale: PushLocale): MomentFormatter {
  const intlLocale = INTL_LOCALE_BY_PUSH_LOCALE[locale];
  const dayAndTime = new Intl.DateTimeFormat(intlLocale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: RACE_TIME_ZONE,
  });
  const timeOfDay = new Intl.DateTimeFormat(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: RACE_TIME_ZONE,
  });
  return {
    dayAndTime: (moment) => dayAndTime.format(moment),
    timeOfDay: (moment) => timeOfDay.format(moment),
  };
}

function renderText(message: PushMessage, locale: PushLocale): PushText {
  const texts = TEXTS_BY_LOCALE[locale];
  const format = buildMomentFormatter(locale);
  switch (message.kind) {
    case 'shotgun-opened':
      return texts['shotgun-opened'](message);
    case 'seat-won':
      return texts['seat-won'](message, format);
    case 'payment-reminder':
      return texts['payment-reminder'](message, format);
    case 'bib-confirmed':
      return texts['bib-confirmed'](message);
    case 'station-passage':
      return texts['station-passage'](message, format);
    case 'loop-finished':
      return texts['loop-finished'](message, format);
  }
}

function composeRunnerPath(runnerSlug: string): string {
  return `/r/${encodeURIComponent(runnerSlug)}`;
}

// @FollowsBlueprint core-decision
export function buildDeliveryKey(message: PushMessage): DeliveryKey {
  switch (message.kind) {
    case 'shotgun-opened':
      return { kind: message.kind, subjectKey: message.editionSlug };
    case 'seat-won':
    case 'payment-reminder':
      return {
        kind: message.kind,
        subjectKey: `${message.requestId}:${message.deadline.toISOString()}`,
      };
    case 'bib-confirmed':
      return {
        kind: message.kind,
        subjectKey: `${message.requestId}:${message.paidAt.toISOString()}`,
      };
    case 'station-passage':
      return {
        kind: message.kind,
        subjectKey: `${message.editionSlug}:${message.runnerSlug}:${message.loopIndex}:${message.stationId}`,
      };
    case 'loop-finished':
      return {
        kind: message.kind,
        subjectKey: `${message.editionSlug}:${message.runnerSlug}:${message.loopIndex}`,
      };
  }
}

function selectUrl(message: PushMessage): string {
  switch (message.kind) {
    case 'shotgun-opened':
      return '/shotgun';
    case 'seat-won':
    case 'payment-reminder':
      return '/paiement';
    case 'bib-confirmed':
      return '/confirmation';
    case 'station-passage':
    case 'loop-finished':
      return composeRunnerPath(message.runnerSlug);
  }
}

export function buildNotificationPayload(
  message: PushMessage,
  locale: PushLocale,
): NotificationPayload {
  const key = buildDeliveryKey(message);
  return {
    ...renderText(message, locale),
    url: selectUrl(message),
    tag: `${key.kind}:${key.subjectKey}`,
  };
}

export function isShotgunOpeningRecent(opensAt: Date, now: Date): boolean {
  const elapsed = now.getTime() - opensAt.getTime();
  return elapsed >= 0 && elapsed < SHOTGUN_OPENING_PUSH_WINDOW_MILLISECONDS;
}

export function selectExpiredDeviceIds(
  targets: readonly { readonly deviceId: string }[],
  outcomes: readonly PushDeliveryOutcome[],
): string[] {
  return targets
    .filter((_, index) => outcomes[index]?.delivery === 'expired')
    .map((target) => target.deviceId);
}

export function selectFailureReports(
  targets: readonly { readonly endpoint: string }[],
  outcomes: readonly PushDeliveryOutcome[],
): PushFailureReport[] {
  return targets.flatMap((target, index) => {
    const outcome = outcomes[index];
    if (outcome?.delivery !== 'failed') return [];
    return [{ host: new URL(target.endpoint).host, statusCode: outcome.statusCode }];
  });
}

export function countDelivered(outcomes: readonly PushDeliveryOutcome[]): number {
  return outcomes.filter((outcome) => outcome.delivery === 'delivered').length;
}
