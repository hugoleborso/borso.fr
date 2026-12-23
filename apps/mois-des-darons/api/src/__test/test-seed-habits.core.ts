import type { SeedPseudo, SeedTaskName } from './test-seed-fixture.core';
import type { SeedPhoto } from './test-seed-photos.core';

const WEEK = 7;

export interface SeedProof {
  readonly photo: SeedPhoto;
  readonly isAdminsOnly: boolean;
}

export interface SeedRefusal {
  readonly refusedBy: SeedPseudo;
  readonly reason: string;
}

export interface SeedHabit {
  readonly pseudo: SeedPseudo;
  readonly task: SeedTaskName;
  readonly hour: number;
  readonly firstDay: number;
  readonly everyDays?: number;
  readonly lastDay?: number;
  readonly proof?: SeedProof;
  readonly refusal?: SeedRefusal;
}

const VISIBLE_MEAL = { photo: 'meal', isAdminsOnly: false } as const;
const VISIBLE_PAPERS = { photo: 'papers', isAdminsOnly: false } as const;
const VISIBLE_APPOINTMENT = { photo: 'appointment', isAdminsOnly: false } as const;
const PRIVATE_APPOINTMENT = { photo: 'appointment', isAdminsOnly: true } as const;
const PRIVATE_PAPERS = { photo: 'papers', isAdminsOnly: true } as const;

// @FollowsBlueprint core-lookup-table
export const HABITS: readonly SeedHabit[] = [
  { pseudo: 'Grand Daron', task: 'run', hour: 8, firstDay: 3, everyDays: 3 },
  { pseudo: 'Grand Daron', task: 'groceries', hour: 10, firstDay: 7, everyDays: WEEK },
  { pseudo: 'Grand Daron', task: 'papers', hour: 21, firstDay: 15, proof: VISIBLE_PAPERS },
  { pseudo: 'Grand Daron', task: 'bloodTest', hour: 9, firstDay: 20, proof: PRIVATE_PAPERS },
  { pseudo: 'Moustache', task: 'run', hour: 7, firstDay: 4, everyDays: 4 },
  { pseudo: 'Moustache', task: 'run', hour: 7, firstDay: 3, everyDays: 8 },
  { pseudo: 'Moustache', task: 'bedtime', hour: 22, firstDay: 5, everyDays: WEEK },
  { pseudo: 'Moustache', task: 'parents', hour: 18, firstDay: 2, everyDays: WEEK },
  { pseudo: 'Moustache', task: 'dentist', hour: 10, firstDay: 17, proof: VISIBLE_APPOINTMENT },
  { pseudo: 'Perceuse', task: 'meal', hour: 19, firstDay: 3, everyDays: 3 },
  { pseudo: 'Perceuse', task: 'meal', hour: 20, firstDay: 2, everyDays: 6, proof: VISIBLE_MEAL },
  { pseudo: 'Perceuse', task: 'groceries', hour: 11, firstDay: 1, everyDays: WEEK },
  { pseudo: 'Perceuse', task: 'papers', hour: 14, firstDay: 6, proof: VISIBLE_PAPERS },
  { pseudo: 'Perceuse', task: 'budget', hour: 21, firstDay: 13 },
  { pseudo: 'Barbecue', task: 'meal', hour: 20, firstDay: 1, everyDays: WEEK },
  { pseudo: 'Barbecue', task: 'meal', hour: 20, firstDay: 2, everyDays: 12 },
  { pseudo: 'Barbecue', task: 'meal', hour: 13, firstDay: 9, everyDays: WEEK, proof: VISIBLE_MEAL },
  { pseudo: 'Barbecue', task: 'groceries', hour: 10, firstDay: 9, everyDays: WEEK },
  { pseudo: 'Barbecue', task: 'savings', hour: 14, firstDay: 12, proof: PRIVATE_PAPERS },
  { pseudo: 'Pantoufle', task: 'bedtime', hour: 22, firstDay: 1, lastDay: 8 },
  { pseudo: 'Pantoufle', task: 'bedtime', hour: 22, firstDay: 11, lastDay: 16 },
  { pseudo: 'Pantoufle', task: 'bedtime', hour: 22, firstDay: 18, lastDay: 21 },
  { pseudo: 'Pantoufle', task: 'bedtime', hour: 22, firstDay: 25, lastDay: 28 },
  { pseudo: 'Pantoufle', task: 'bloodTest', hour: 8, firstDay: 13, proof: PRIVATE_APPOINTMENT },
  { pseudo: 'Tondeuse', task: 'sheets', hour: 17, firstDay: 2, everyDays: WEEK },
  { pseudo: 'Tondeuse', task: 'groceries', hour: 11, firstDay: 3 },
  { pseudo: 'Tondeuse', task: 'groceries', hour: 11, firstDay: 6 },
  { pseudo: 'Tondeuse', task: 'groceries', hour: 11, firstDay: 17, everyDays: WEEK },
  {
    pseudo: 'Tondeuse',
    task: 'dentist',
    hour: 15,
    firstDay: 8,
    proof: VISIBLE_PAPERS,
    refusal: {
      refusedBy: 'Perceuse',
      reason: 'Ce sont des classeurs, pas une date de rendez-vous.',
    },
  },
  { pseudo: 'Tondeuse', task: 'dentist', hour: 15, firstDay: 14, proof: VISIBLE_APPOINTMENT },
  { pseudo: 'Claquette', task: 'run', hour: 18, firstDay: 7, everyDays: WEEK },
  { pseudo: 'Claquette', task: 'water', hour: 7, firstDay: 5, everyDays: WEEK },
  { pseudo: 'Claquette', task: 'water', hour: 7, firstDay: 6, everyDays: WEEK },
  { pseudo: 'Claquette', task: 'water', hour: 15, firstDay: 6, everyDays: WEEK },
  { pseudo: 'Claquette', task: 'parents', hour: 17, firstDay: 8, everyDays: WEEK },
  { pseudo: 'Claquette', task: 'budget', hour: 21, firstDay: 11 },
  { pseudo: 'Bricole', task: 'papers', hour: 20, firstDay: 5, proof: VISIBLE_PAPERS },
  { pseudo: 'Bricole', task: 'parents', hour: 11, firstDay: 2 },
  { pseudo: 'Bricole', task: 'parents', hour: 11, firstDay: 7 },
  { pseudo: 'Bricole', task: 'parents', hour: 11, firstDay: 17, everyDays: WEEK },
  { pseudo: 'Bricole', task: 'meal', hour: 19, firstDay: 4, everyDays: WEEK },
];
