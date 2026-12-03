import { MessageDirection } from '@prisma/client';

// How long the customer has to stay silent after our reply before the follow-up goes out.
export const FOLLOW_UP_DELAY_MS = 2 * 60 * 60 * 1000;

// Enough history to find the customer's last message behind a run of agent replies.
export const FOLLOW_UP_LOOKBACK_MESSAGES = 30;

// Only contacts carrying this label (matched case-insensitively) get followed up.
export const FOLLOW_UP_LABEL_NAME = 'Inbound';

// Used for {{1}} when the contact has no name on file.
const NAME_FALLBACK = 'Kak';

export interface FollowUpMessage {
  direction: MessageDirection;
  timestamp: Date;
  metadata: unknown;
}

interface MessageFlags {
  autoReply?: boolean;
  autoFollowUp?: boolean;
  broadcastId?: string;
}

function flagsOf(message: FollowUpMessage): MessageFlags {
  return (message.metadata as MessageFlags | null) ?? {};
}

/**
 * Whether the customer should get the auto follow-up now. `newestFirst` holds the
 * contact's recent messages ordered by timestamp descending.
 *
 * Due when the last message (ignoring outside-hours auto-replies) is a real reply from
 * us — bot or human, not a broadcast and not an earlier follow-up — that answers
 * something the customer wrote, was sent after the feature was turned on, and has gone
 * unanswered for FOLLOW_UP_DELAY_MS. Because an earlier follow-up then becomes the last
 * message, each silence gets exactly one follow-up.
 */
export function isFollowUpDue(
  newestFirst: readonly FollowUpMessage[],
  now: Date,
  enabledAt: Date | null,
): boolean {
  if (!enabledAt) return false;

  const relevant = newestFirst.filter((m) => flagsOf(m).autoReply !== true);
  const [latest, ...older] = relevant;
  if (!latest || latest.direction !== MessageDirection.OUTBOUND) return false;

  const flags = flagsOf(latest);
  if (flags.autoFollowUp === true || flags.broadcastId) return false;

  const sentAt = latest.timestamp.getTime();
  if (sentAt < enabledAt.getTime()) return false;
  if (now.getTime() - sentAt < FOLLOW_UP_DELAY_MS) return false;

  return older.some((m) => m.direction === MessageDirection.INBOUND);
}

interface TemplateComponentLike {
  type?: string;
  text?: string;
}

/** Number of distinct {{n}} placeholders in the template's BODY. */
export function countBodyVariables(components: unknown): number {
  const list = Array.isArray(components) ? (components as TemplateComponentLike[]) : [];
  const body = list.find((c) => c.type === 'BODY');
  const matches = body?.text?.match(/\{\{\d+\}\}/g) ?? [];
  return new Set(matches).size;
}

/** Body parameters for the follow-up: {{1}} is the contact's name, if the template has it. */
export function buildFollowUpBodyParams(variableCount: number, contactName: string | null): string[] {
  if (variableCount === 0) return [];
  const name = contactName?.trim();
  return [name || NAME_FALLBACK];
}
