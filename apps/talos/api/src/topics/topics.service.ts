import { readContentFile } from '../content/content.service';
import { parseTopics, type Topics } from './topics.core';

const TOPICS_PATH = 'etat/sujets.json';

// @FollowsBlueprint service-read-model
export async function readTopics(): Promise<Topics> {
  return parseTopics(await readContentFile(TOPICS_PATH));
}
