export type MessageLength = 'short' | 'long';

const LONGEST_SHORT_MESSAGE = 48;

// @FollowsBlueprint core-appearance
export function selectMessageLength(message: string): MessageLength {
  return message.length > LONGEST_SHORT_MESSAGE ? 'long' : 'short';
}
