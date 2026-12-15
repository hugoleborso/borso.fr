import { z } from 'zod';

const ANSWER_PREFIXES = ['The user answered:', 'Your questions have been answered:'];
const HARNESS_MARKERS = [
  '<system-reminder>',
  '<task-notification>',
  '[SYSTEM NOTIFICATION',
  'Stop hook feedback:',
  'Another Claude session sent a message:',
  "This session's worker process was restarted",
  '<agent-message',
  '<artifact-view-context',
  'The summarized conversation included',
  'This session is being continued from a previous conversation',
];

const textBlockSchema = z.object({ type: z.literal('text'), text: z.string() });
const toolResultSchema = z.object({ type: z.literal('tool_result'), content: z.unknown() });
const userLineSchema = z.object({
  type: z.literal('user'),
  timestamp: z.string(),
  message: z.object({ content: z.unknown() }),
  isMeta: z.boolean().optional(),
  isSidechain: z.boolean().optional(),
  clientPlatform: z.string().optional(),
  origin: z.object({ kind: z.string() }).optional(),
});
const queuedCommandSchema = z.object({
  type: z.literal('attachment'),
  timestamp: z.string(),
  attachment: z.object({
    type: z.literal('queued_command'),
    prompt: z.unknown(),
    origin: z.object({ kind: z.literal('human') }),
  }),
});

export interface OperatorMessage {
  readonly at: string;
  readonly text: string;
  readonly isAnswer: boolean;
}

const WRAPPER_BLOCKS =
  /<(system-reminder|artifact-view-context|task-notification)\b[^>]*>[\s\S]*?<\/\1>/gu;
const WRAPPER_LINES = /^(\(The JSON line above[^\n]*|<artifact-content-authored-by-others\/>)$/gmu;

export function stripHarnessWrappers(text: string): string {
  return text.replaceAll(WRAPPER_BLOCKS, '').replaceAll(WRAPPER_LINES, '').trim();
}

function isTypedByTheOperator(text: string): boolean {
  return text.length > 0 && !HARNESS_MARKERS.some((marker) => text.startsWith(marker));
}

function readAnswer(block: unknown): string | null {
  const result = toolResultSchema.safeParse(block);
  if (!result.success || typeof result.data.content !== 'string') return null;
  const text = result.data.content;
  return ANSWER_PREFIXES.some((prefix) => text.startsWith(prefix)) ? text : null;
}

const OPERATOR_COMMENT =
  /\[the user \((?:owner|editor|commenter)\) — ([^\]\n]+)\]\n\s+[0-9a-f]+\| ([^\n]+)/gu;

function readArtifactComments(block: unknown): OperatorMessage[] {
  const result = toolResultSchema.safeParse(block);
  if (!result.success) return [];
  const text = readTyped(result.data.content);
  if (text === null) return [];
  return [...text.matchAll(OPERATOR_COMMENT)].map((match) => ({
    at: String(match[1]),
    text: `(artifact comment) ${String(match[2])}`,
    isAnswer: false,
  }));
}

function readTyped(content: unknown): string | null {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return null;
  const texts = content.flatMap((block) => {
    const text = textBlockSchema.safeParse(block);
    return text.success ? [text.data.text] : [];
  });
  return texts.length === content.length ? texts.join('\n') : null;
}

function readHumanTurn(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const texts = content.flatMap((block) => {
    const text = textBlockSchema.safeParse(block);
    return text.success ? [text.data.text] : [];
  });
  const images = content.length - texts.length;
  return [...texts, ...(images > 0 ? [`(${images} image(s) attached)`] : [])].join('\n');
}

function readQueuedCommand(raw: unknown): OperatorMessage[] {
  const queued = queuedCommandSchema.safeParse(raw);
  if (!queued.success) return [];
  const text = stripHarnessWrappers(readHumanTurn(queued.data.attachment.prompt));
  return isTypedByTheOperator(text) ? [{ at: queued.data.timestamp, text, isAnswer: false }] : [];
}

// @FollowsBlueprint utils-pure-module
export function selectOperatorMessages(transcript: readonly unknown[]): OperatorMessage[] {
  return transcript.flatMap((raw): OperatorMessage[] => {
    const line = userLineSchema.safeParse(raw);
    if (!line.success) return readQueuedCommand(raw);
    const { timestamp: at, message, isMeta, isSidechain, clientPlatform, origin } = line.data;
    if (isMeta === true || isSidechain === true || clientPlatform === 'claude_code_mcp_seed') {
      return [];
    }
    const { content } = message;
    const typedRaw = origin?.kind === 'human' ? readHumanTurn(content) : readTyped(content);
    const typed = typedRaw === null ? null : stripHarnessWrappers(typedRaw);
    if (typed !== null) {
      return isTypedByTheOperator(typed) ? [{ at, text: typed, isAnswer: false }] : [];
    }
    if (!Array.isArray(content)) return [];
    const answers = content.flatMap((block) => readAnswer(block) ?? []);
    return [
      ...answers.map((text) => ({ at, text, isAnswer: true })),
      ...content.flatMap(readArtifactComments),
    ];
  });
}
