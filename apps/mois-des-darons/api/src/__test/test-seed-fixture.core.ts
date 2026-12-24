import type { TaskLimit } from '@domain/competition.types';

export const SEED_PASSWORD = 'mois-des-darons-preview';

export interface SeedMember {
  readonly pseudo: string;
  readonly goalPoints: number | null;
  readonly isAdmin: boolean;
}

// @FollowsBlueprint core-lookup-table
export const SEED_MEMBERS = [
  { pseudo: 'Grand Daron', goalPoints: 400, isAdmin: true },
  { pseudo: 'Moustache', goalPoints: 500, isAdmin: true },
  { pseudo: 'Perceuse', goalPoints: 450, isAdmin: true },
  { pseudo: 'Barbecue', goalPoints: 300, isAdmin: false },
  { pseudo: 'Pantoufle', goalPoints: null, isAdmin: false },
  { pseudo: 'Tondeuse', goalPoints: 350, isAdmin: false },
  { pseudo: 'Claquette', goalPoints: 250, isAdmin: false },
  { pseudo: 'Bricole', goalPoints: 200, isAdmin: false },
] as const satisfies readonly SeedMember[];

export type SeedPseudo = (typeof SEED_MEMBERS)[number]['pseudo'];

export interface SeedTask {
  readonly title: string;
  readonly detail: string | null;
  readonly limit: TaskLimit;
  readonly proposedBy: SeedPseudo;
  readonly votes: Readonly<Partial<Record<SeedPseudo, number | 'refusal'>>>;
  readonly isPointsVoteWithdrawn?: true;
}

interface ClosedSeedTask extends SeedTask {
  readonly daysBeforeTheMonth: number;
}

export const CLOSED_TASKS = {
  dentist: {
    title: 'Prendre rendez-vous chez le dentiste',
    daysBeforeTheMonth: 9,
    detail: 'Le rendez-vous est pris, pas encore passé.',
    limit: 'once',
    proposedBy: 'Moustache',
    votes: { 'Grand Daron': 40, Moustache: 45, Perceuse: 35 },
  },
  bloodTest: {
    title: 'Faire une prise de sang',
    daysBeforeTheMonth: 9,
    detail: null,
    limit: 'once',
    proposedBy: 'Pantoufle',
    votes: { 'Grand Daron': 30, Perceuse: 25 },
  },
  savings: {
    title: "Ouvrir un livret d'épargne",
    daysBeforeTheMonth: 8,
    detail: 'Avec un premier versement, même petit.',
    limit: 'once',
    proposedBy: 'Barbecue',
    votes: { 'Grand Daron': 35, Moustache: 'refusal', Perceuse: 40 },
  },
  budget: {
    title: 'Faire son budget du mois',
    daysBeforeTheMonth: 8,
    detail: null,
    limit: 'once',
    proposedBy: 'Claquette',
    votes: { 'Grand Daron': 20, Moustache: 25 },
  },
  groceries: {
    title: 'Faire les courses',
    daysBeforeTheMonth: 7,
    detail: 'Les vraies, pour la semaine.',
    limit: 'weekly',
    proposedBy: 'Tondeuse',
    votes: { 'Grand Daron': 15, Moustache: 10, Perceuse: 20 },
  },
  sheets: {
    title: 'Changer les draps',
    daysBeforeTheMonth: 7,
    detail: null,
    limit: 'weekly',
    proposedBy: 'Tondeuse',
    votes: { Moustache: 6, Perceuse: 10 },
  },
  parents: {
    title: 'Appeler ses parents',
    daysBeforeTheMonth: 6,
    detail: null,
    limit: 'weekly',
    proposedBy: 'Bricole',
    votes: { 'Grand Daron': 10, Moustache: 10, Perceuse: 10 },
  },
  bedtime: {
    title: 'Se coucher avant 23 h',
    daysBeforeTheMonth: 6,
    detail: 'Au lit, lumière éteinte, téléphone posé.',
    limit: 'daily',
    proposedBy: 'Pantoufle',
    votes: { 'Grand Daron': 10, Perceuse: 10 },
  },
  meal: {
    title: 'Cuisiner un vrai repas',
    daysBeforeTheMonth: 5,
    detail: null,
    limit: 'daily',
    proposedBy: 'Perceuse',
    votes: { 'Grand Daron': 12, Moustache: 10, Perceuse: 14 },
  },
  run: {
    title: 'Aller courir',
    daysBeforeTheMonth: 5,
    detail: 'Au moins trente minutes.',
    limit: 'daily',
    proposedBy: 'Grand Daron',
    votes: { 'Grand Daron': 15, Moustache: 25, Perceuse: 20 },
  },
  papers: {
    title: 'Trier ses papiers',
    daysBeforeTheMonth: 4,
    detail: null,
    limit: 'once',
    proposedBy: 'Bricole',
    votes: { 'Grand Daron': 25, Moustache: 20, Perceuse: 30 },
  },
  water: {
    title: "Boire un verre d'eau au réveil",
    daysBeforeTheMonth: 4,
    detail: null,
    limit: 'unlimited',
    proposedBy: 'Claquette',
    votes: { 'Grand Daron': 2 },
  },
  socks: {
    title: 'Repasser ses chaussettes',
    daysBeforeTheMonth: 3,
    detail: null,
    limit: 'daily',
    proposedBy: 'Claquette',
    votes: { Moustache: 'refusal', Perceuse: 'refusal' },
  },
  dawn: {
    title: 'Se lever à 5 h du matin',
    daysBeforeTheMonth: 3,
    detail: 'Même le dimanche.',
    limit: 'daily',
    proposedBy: 'Barbecue',
    votes: { Perceuse: 'refusal' },
    isPointsVoteWithdrawn: true,
  },
} as const satisfies Readonly<Record<string, ClosedSeedTask>>;

export type SeedTaskName = keyof typeof CLOSED_TASKS;

interface OpenSeedTask extends SeedTask {
  readonly hoursAgo: number;
}

export const OPEN_TASKS: readonly OpenSeedTask[] = [
  {
    title: 'Faire vérifier sa vue',
    detail: null,
    limit: 'once',
    proposedBy: 'Bricole',
    hoursAgo: 1,
    votes: {},
  },
  {
    title: 'Résilier un abonnement oublié',
    detail: 'Salle de sport comprise.',
    limit: 'unlimited',
    proposedBy: 'Barbecue',
    hoursAgo: 9,
    votes: { Moustache: 20 },
  },
  {
    title: 'Préparer ses repas du midi',
    detail: null,
    limit: 'weekly',
    proposedBy: 'Perceuse',
    hoursAgo: 20,
    votes: { 'Grand Daron': 15, Perceuse: 'refusal' },
  },
];
