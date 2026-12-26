/** @DependsOnExternal browser-image-decoding */
import boardTiles from '@site/assets/board-tiles.webp';
import figureBodies from '@site/assets/figure-bodies.webp';
import figureShadows from '@site/assets/figure-shadows.webp';
import { useSyncExternalStore } from 'react';

export const FIGURE_SHEETS = { bodies: figureBodies, shadows: figureShadows } as const;
export const TILE_SHEET_SOURCE = boardTiles;

const listeners = new Set<() => void>();
let heldInMemory: readonly (HTMLImageElement | null)[] | null = null;
let tilesInMemory: HTMLImageElement | null = null;

async function decodeSheet(source: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function isDecodingKnown(): boolean {
  return 'decode' in HTMLImageElement.prototype;
}

function announceImages(): void {
  listeners.forEach((listener) => listener());
}

async function holdFigures(): Promise<void> {
  heldInMemory = await Promise.all(
    Object.values(FIGURE_SHEETS).map((source) => decodeSheet(source).catch(() => null)),
  );
  announceImages();
}

async function holdTiles(): Promise<void> {
  tilesInMemory = await decodeSheet(TILE_SHEET_SOURCE).catch(() => null);
  announceImages();
}

export async function prepareBoardImages(): Promise<void> {
  await Promise.all([holdFigures(), holdTiles()]);
}

function subscribeToFigureImages(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function areFigureImagesReady(): boolean {
  return heldInMemory !== null || !isDecodingKnown();
}

function areTilePicturesReady(): boolean {
  return tilesInMemory !== null || !isDecodingKnown();
}

// @FollowsBlueprint hook-external-store
export function useAreFigureImagesReady(): boolean {
  return useSyncExternalStore(subscribeToFigureImages, areFigureImagesReady, areFigureImagesReady);
}

export function useAreTilePicturesReady(): boolean {
  return useSyncExternalStore(subscribeToFigureImages, areTilePicturesReady, areTilePicturesReady);
}
