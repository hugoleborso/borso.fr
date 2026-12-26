import { OPENING_RECOGNITIONS } from '@/training/openings/opening-recognition.utils';
import { buildDecksDocument } from '../../../scripts/decks/deck-build.core';
import {
  DECK_CONTENT_ROOTS,
  readDeckBuildInput,
} from '../../../scripts/decks/deck-folders.adapter';
import {
  readTrainingDocuments,
  TRAINING_CONTENT_ROOT,
} from '../../../scripts/training/training-files.adapter';

export interface ShippedText {
  language: 'en' | 'fr';
  text: string;
  fen: string | null;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function listTexts(value: unknown, fenAbove: string | null = null): ShippedText[] {
  if (Array.isArray(value)) return value.flatMap((entry) => listTexts(entry, fenAbove));
  if (!isPlainRecord(value)) return [];
  const fen = typeof value.fen === 'string' ? value.fen : fenAbove;
  const { en, fr } = value;
  if (typeof en === 'string' && typeof fr === 'string') {
    return [
      { language: 'en', text: en, fen },
      { language: 'fr', text: fr, fen },
    ];
  }
  return Object.values(value).flatMap((entry) => listTexts(entry, fen));
}

function listCatalogueTexts(catalogue: unknown, language: 'en' | 'fr'): ShippedText[] {
  if (typeof catalogue === 'string') return [{ language, text: catalogue, fen: null }];
  if (!isPlainRecord(catalogue)) return [];
  return Object.values(catalogue).flatMap((entry) => listCatalogueTexts(entry, language));
}

function listDeckTexts(): ShippedText[] {
  const input = readDeckBuildInput(DECK_CONTENT_ROOTS);
  const build = buildDecksDocument(input);
  if (!build.ok) throw new Error(build.problems.join('\n'));
  const ideas = build.document.decks.flatMap((deck) => deck.ideas);
  return [
    ...ideas.flatMap(({ en, fr, positionKey }) => listTexts({ en, fr, fen: positionKey })),
    ...listCatalogueTexts(input.catalogues.en, 'en'),
    ...listCatalogueTexts(input.catalogues.fr, 'fr'),
  ];
}

export const SHIPPED_TEXTS: [source: string, readTexts: () => ShippedText[]][] = [
  ['the ideas and the interface', listDeckTexts],
  ['the training content', () => listTexts(readTrainingDocuments(TRAINING_CONTENT_ROOT))],
  ['the marks of an opening', () => listTexts(OPENING_RECOGNITIONS)],
];
