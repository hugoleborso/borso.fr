import { stripMarkdownExtension } from '@domain/markdown-page.core';
import { readWeather, type Weather } from '@domain/weather.core';
import { z } from 'zod';
import { parseJsonOrNull } from '../helpers/json/json.core';

export interface Topic {
  readonly page: string;
  readonly title: string;
  readonly weather: Weather | null;
  readonly reason: string | null;
  readonly commitmentPaths: readonly string[];
}

export interface Topics {
  readonly generatedAt: string | null;
  readonly topics: readonly Topic[];
}

const TITLE_FIELD = 'titre';
const TOPICS_FIELD = 'sujets';
const COMMITMENTS_FIELD = 'engagements';

const topicsFileSchema = z.object({
  genere: z.string().min(1).nullable().catch(null),
  [TOPICS_FIELD]: z.array(z.unknown()),
});

const topicSchema = z.object({
  page: z.string().min(1),
  [TITLE_FIELD]: z.string().min(1),
  meteo: z.string().nullable().catch(null),
  raison: z.string().min(1).nullable().catch(null),
  [COMMITMENTS_FIELD]: z.array(z.unknown()).catch([]),
});

const NO_TOPICS: Topics = { generatedAt: null, topics: [] };

function isText(entry: unknown): entry is string {
  return typeof entry === 'string';
}

function readTopic(entry: unknown): Topic | null {
  const topicEntry = topicSchema.safeParse(entry);
  if (!topicEntry.success) return null;
  return {
    page: topicEntry.data.page,
    title: topicEntry.data[TITLE_FIELD],
    weather: readWeather(topicEntry.data.meteo),
    reason: topicEntry.data.raison,
    commitmentPaths: topicEntry.data[COMMITMENTS_FIELD]
      .filter(isText)
      .map((path) => stripMarkdownExtension(path)),
  };
}

// @FollowsBlueprint core-parse-untrusted
export function parseTopics(raw: string | null): Topics {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a missing state parses to null and fails the schema below exactly like this early answer.
  if (raw === null) return NO_TOPICS;
  const topicsFile = topicsFileSchema.safeParse(parseJsonOrNull(raw));
  if (!topicsFile.success) return NO_TOPICS;
  return {
    generatedAt: topicsFile.data.genere,
    topics: topicsFile.data[TOPICS_FIELD]
      .map((entry) => readTopic(entry))
      .filter((topic) => topic !== null),
  };
}
