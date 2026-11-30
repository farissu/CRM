import { Channel, MessageDirection, Prisma } from '@prisma/client';
import prisma from '../config/database';
import {
  buildActivities,
  buildSession,
  deriveSource,
  type BroadcastDeliveryStatus,
  type ContactActivity,
  type ContactSource,
  type MessageSnapshot,
  type SessionInfo,
} from './contactInsights.builder';

/** Caps keep the panel query bounded for long-lived contacts that received many broadcasts. */
const MAX_BROADCASTS = 50;
const PREVIEW_LENGTH = 120;

export interface ContactBroadcastEntry {
  id: string;
  broadcastId: string;
  broadcastName: string;
  templateName: string;
  status: BroadcastDeliveryStatus;
  at: string;
  error: string | null;
}

export interface ContactInsights {
  contact: {
    id: string;
    name: string | null;
    phoneNumber: string;
    email: string | null;
    channel: Channel;
    createdAt: string;
  };
  source: ContactSource;
  session: SessionInfo;
  assignedAgent: { id: string; name: string } | null;
  stats: {
    conversations: number;
    inboundMessages: number;
    outboundMessages: number;
  };
  broadcasts: ContactBroadcastEntry[];
  activities: ContactActivity[];
}

export class ContactNotFoundError extends Error {
  constructor(contactId: string) {
    super(`Contact ${contactId} not found`);
    this.name = 'ContactNotFoundError';
  }
}

const messagePreviewSelect = {
  timestamp: true,
  text: true,
  caption: true,
  messageType: true,
} satisfies Prisma.MessageSelect;

type PreviewRow = Prisma.MessageGetPayload<{ select: typeof messagePreviewSelect }>;

function toSnapshot(row: PreviewRow | null): MessageSnapshot | null {
  if (!row) return null;
  const raw = row.text || row.caption || `[${row.messageType.toLowerCase()}]`;
  const preview = raw.length > PREVIEW_LENGTH ? `${raw.slice(0, PREVIEW_LENGTH)}…` : raw;
  return { timestamp: row.timestamp, preview };
}

function findEdgeInbound(contactId: string, order: Prisma.SortOrder) {
  return prisma.message.findFirst({
    where: { conversation: { contactId }, direction: MessageDirection.INBOUND },
    orderBy: { timestamp: order },
    select: messagePreviewSelect,
  });
}

async function findBroadcastRecipients(phoneNumber: string, channel: Channel, companyId: string) {
  // Broadcasts only go out over WhatsApp, keyed by the recipient's phone number.
  if (channel !== Channel.WHATSAPP) return [];
  return prisma.broadcastRecipient.findMany({
    where: { phoneNumber, broadcast: { companyId } },
    orderBy: { createdAt: 'desc' },
    take: MAX_BROADCASTS,
    select: {
      id: true,
      status: true,
      sentAt: true,
      createdAt: true,
      error: true,
      broadcast: { select: { id: true, name: true, template: { select: { name: true } } } },
    },
  });
}

export class ContactInsightsService {
  async getInsights(contactId: string, companyId: string, now: Date = new Date()): Promise<ContactInsights> {
    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      select: { id: true, name: true, phoneNumber: true, email: true, channel: true, createdAt: true },
    });
    if (!contact) throw new ContactNotFoundError(contactId);

    const [conversations, firstMessage, firstInbound, lastInbound, messageCounts, recipients, labels] = await Promise.all([
      prisma.conversation.findMany({
        where: { contactId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          assignedAgent: { select: { id: true, name: true } },
        },
      }),
      prisma.message.findFirst({
        where: { conversation: { contactId } },
        orderBy: { timestamp: 'asc' },
        select: { direction: true, metadata: true },
      }),
      findEdgeInbound(contactId, 'asc'),
      findEdgeInbound(contactId, 'desc'),
      prisma.message.groupBy({
        by: ['direction'],
        where: { conversation: { contactId } },
        _count: { _all: true },
      }),
      findBroadcastRecipients(contact.phoneNumber, contact.channel, companyId),
      prisma.contactLabel.findMany({
        where: { contactId },
        select: { createdAt: true, label: { select: { name: true, color: true } } },
      }),
    ]);

    const broadcastEvents = recipients.map(recipient => ({
      id: recipient.id,
      name: recipient.broadcast.name,
      status: recipient.status,
      at: recipient.sentAt ?? recipient.createdAt,
      error: recipient.error,
    }));

    const broadcasts: ContactBroadcastEntry[] = recipients.map((recipient, index) => ({
      id: recipient.id,
      broadcastId: recipient.broadcast.id,
      broadcastName: recipient.broadcast.name,
      templateName: recipient.broadcast.template.name,
      status: recipient.status,
      at: broadcastEvents[index].at.toISOString(),
      error: recipient.error,
    }));

    const countFor = (direction: MessageDirection) =>
      messageCounts.find(row => row.direction === direction)?._count._all ?? 0;

    const firstInboundSnapshot = toSnapshot(firstInbound);
    const lastInboundSnapshot = toSnapshot(lastInbound);

    return {
      contact: { ...contact, createdAt: contact.createdAt.toISOString() },
      source: deriveSource(firstMessage),
      session: buildSession(lastInboundSnapshot?.timestamp ?? null, now),
      assignedAgent: conversations[0]?.assignedAgent ?? null,
      stats: {
        conversations: conversations.length,
        inboundMessages: countFor(MessageDirection.INBOUND),
        outboundMessages: countFor(MessageDirection.OUTBOUND),
      },
      broadcasts,
      activities: buildActivities({
        contactCreatedAt: contact.createdAt,
        firstInbound: firstInboundSnapshot,
        lastInbound: lastInboundSnapshot,
        conversations,
        broadcasts: broadcastEvents,
        labels: labels.map(entry => ({ ...entry.label, addedAt: entry.createdAt })),
      }),
    };
  }
}

export const contactInsightsService = new ContactInsightsService();
