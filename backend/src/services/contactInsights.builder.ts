/**
 * Pure helpers that turn raw contact history (already fetched from the DB) into the
 * shapes the "Info pelanggan" side panel renders. Kept free of Prisma so they can be
 * unit-tested without a database.
 */

/** WhatsApp's customer service window: free-form replies are allowed for 24h after the customer's last message. */
export const SESSION_WINDOW_MS = 24 * 60 * 60 * 1000;

export type ContactSource = 'BROADCAST' | 'CUSTOMER' | 'AGENT' | 'UNKNOWN';

export type BroadcastDeliveryStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export type ActivityKind =
  | 'CONTACT_CREATED'
  | 'FIRST_CHAT'
  | 'LAST_INBOUND'
  | 'CONVERSATION_STARTED'
  | 'CONVERSATION_RESOLVED'
  | 'BROADCAST_RECEIVED'
  | 'BROADCAST_FAILED'
  | 'LABEL_ADDED';

export interface ContactActivity {
  id: string;
  kind: ActivityKind;
  at: string;
  title: string;
  detail: string | null;
}

export interface SessionInfo {
  isActive: boolean;
  lastInboundAt: string | null;
  expiresAt: string | null;
}

export interface FirstMessageInput {
  direction: 'INBOUND' | 'OUTBOUND';
  metadata: unknown;
}

export interface MessageSnapshot {
  timestamp: Date;
  preview: string | null;
}

export interface ConversationSnapshot {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  status: 'OPEN' | 'RESOLVED' | 'PENDING';
}

export interface BroadcastSnapshot {
  id: string;
  name: string;
  status: BroadcastDeliveryStatus;
  at: Date;
  error: string | null;
}

export interface LabelSnapshot {
  name: string;
  color: string;
  addedAt: Date;
}

export interface InsightSources {
  contactCreatedAt: Date;
  firstInbound: MessageSnapshot | null;
  lastInbound: MessageSnapshot | null;
  conversations: readonly ConversationSnapshot[];
  broadcasts: readonly BroadcastSnapshot[];
  labels: readonly LabelSnapshot[];
}

function hasBroadcastId(metadata: unknown): boolean {
  return typeof metadata === 'object' && metadata !== null && 'broadcastId' in metadata;
}

/** How the relationship started: whoever sent the very first message across all of the contact's conversations. */
export function deriveSource(firstMessage: FirstMessageInput | null): ContactSource {
  if (!firstMessage) return 'UNKNOWN';
  if (firstMessage.direction === 'INBOUND') return 'CUSTOMER';
  return hasBroadcastId(firstMessage.metadata) ? 'BROADCAST' : 'AGENT';
}

export function buildSession(lastInboundAt: Date | null, now: Date): SessionInfo {
  if (!lastInboundAt) return { isActive: false, lastInboundAt: null, expiresAt: null };

  const expiresAt = new Date(lastInboundAt.getTime() + SESSION_WINDOW_MS);
  return {
    isActive: expiresAt.getTime() > now.getTime(),
    lastInboundAt: lastInboundAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

function activity(id: string, kind: ActivityKind, at: Date, title: string, detail: string | null = null): ContactActivity {
  return { id, kind, at: at.toISOString(), title, detail };
}

function messageActivities(sources: InsightSources): ContactActivity[] {
  const { firstInbound, lastInbound } = sources;
  const first = firstInbound
    ? [activity('first-chat', 'FIRST_CHAT', firstInbound.timestamp, 'Pertama kali chat', firstInbound.preview)]
    : [];
  const isSameAsFirst =
    firstInbound !== null && lastInbound !== null && firstInbound.timestamp.getTime() === lastInbound.timestamp.getTime();
  const last =
    lastInbound && !isSameAsFirst
      ? [activity('last-inbound', 'LAST_INBOUND', lastInbound.timestamp, 'Pesan terakhir dari pelanggan', lastInbound.preview)]
      : [];
  return [...first, ...last];
}

function conversationActivities(conversations: readonly ConversationSnapshot[]): ContactActivity[] {
  return conversations.flatMap(conversation => {
    const started = activity(`conv-start-${conversation.id}`, 'CONVERSATION_STARTED', conversation.createdAt, 'Percakapan dimulai');
    if (conversation.status !== 'RESOLVED') return [started];
    // There is no resolvedAt column; a resolved conversation is not touched again
    // (new messages open a fresh conversation), so updatedAt is the resolve time.
    return [
      started,
      activity(`conv-resolved-${conversation.id}`, 'CONVERSATION_RESOLVED', conversation.updatedAt, 'Percakapan diselesaikan'),
    ];
  });
}

function broadcastActivities(broadcasts: readonly BroadcastSnapshot[]): ContactActivity[] {
  return broadcasts.map(broadcast =>
    broadcast.status === 'FAILED'
      ? activity(`bc-${broadcast.id}`, 'BROADCAST_FAILED', broadcast.at, `Broadcast ${broadcast.name} gagal terkirim`, broadcast.error)
      : activity(`bc-${broadcast.id}`, 'BROADCAST_RECEIVED', broadcast.at, `Menerima broadcast ${broadcast.name}`)
  );
}

function labelActivities(labels: readonly LabelSnapshot[]): ContactActivity[] {
  return labels.map(label => activity(`label-${label.name}`, 'LABEL_ADDED', label.addedAt, `Label ${label.name} ditambahkan`));
}

/** Every known event in the contact's history, newest first. */
export function buildActivities(sources: InsightSources): ContactActivity[] {
  const all = [
    activity('contact-created', 'CONTACT_CREATED', sources.contactCreatedAt, 'Kontak dibuat'),
    ...messageActivities(sources),
    ...conversationActivities(sources.conversations),
    ...broadcastActivities(sources.broadcasts),
    ...labelActivities(sources.labels),
  ];
  return all.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
