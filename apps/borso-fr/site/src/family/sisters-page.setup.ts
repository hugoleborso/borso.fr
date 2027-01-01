import decorationUrl from '../../family/poop.png';
import {
  composeRainProperties,
  isSquishOver,
  listBurstProperties,
  listTitleWords,
  type TitleWord,
} from './decorations.core';

const RAIN_COUNT = 30;
const BURST_LIFETIME_MS = 1200;
const SQUISH_CLASS = 'is-squished';

function getElementById(elementId: string): HTMLElement {
  const element = document.getElementById(elementId);
  if (element === null) throw new Error(`#${elementId} not found`);
  return element;
}

function setProperties(element: HTMLElement, properties: Readonly<Record<string, string>>): void {
  for (const [name, value] of Object.entries(properties)) element.style.setProperty(name, value);
}

function buildDecorationImage(): HTMLImageElement {
  const image = document.createElement('img');
  image.src = decorationUrl;
  image.alt = '';
  return image;
}

function buildWord(letters: TitleWord['letters']): HTMLElement {
  const word = document.createElement('span');
  word.className = 'word';
  word.setAttribute('aria-hidden', 'true');
  for (const { character, position } of letters) {
    const letter = document.createElement('span');
    letter.className = 'letter';
    letter.style.setProperty('--index', String(position));
    letter.textContent = character;
    word.append(letter);
  }
  return word;
}

function cutTitleInLetters(title: HTMLElement): void {
  const text = title.textContent;
  title.setAttribute('aria-label', text);
  title.replaceChildren();
  for (const { spaceBefore, letters } of listTitleWords(text)) {
    title.append(spaceBefore, buildWord(letters));
  }
}

function startRain(): void {
  for (let index = 0; index < RAIN_COUNT; index++) {
    const decoration = document.createElement('div');
    decoration.className = 'poop';
    setProperties(decoration, composeRainProperties(Math.random));
    decoration.append(buildDecorationImage());
    document.body.append(decoration);
  }
}

function squish(photo: HTMLElement): void {
  photo.classList.remove(SQUISH_CLASS);
  photo.getBoundingClientRect();
  photo.classList.add(SQUISH_CLASS);
}

// @FollowsBlueprint browser-edge-module
function burstAround(tap: PointerEvent): void {
  for (const properties of listBurstProperties(tap, Math.random)) {
    const piece = buildDecorationImage();
    piece.className = 'burst';
    setProperties(piece, properties);
    document.body.append(piece);
    setTimeout(() => {
      piece.remove();
    }, BURST_LIFETIME_MS);
  }
}

cutTitleInLetters(getElementById('title'));
startRain();

const photo = getElementById('photo');
photo.addEventListener('pointerdown', (event) => {
  squish(photo);
  burstAround(event);
});
photo.addEventListener('animationend', ({ animationName }) => {
  if (!isSquishOver(animationName)) return;
  photo.classList.remove(SQUISH_CLASS);
});
