import { Channel, ConversationStatus, MessageDirection, MessageStatus, MessageTemplate, MessageType, Prisma, TemplateStatus } from '@prisma/client';
import prisma from '../config/database';
import { io } from '../index';
import { whatsAppService } from './whatsapp.service';
import { uploadTemplateMedia } from './templateMedia.service';
import { renderTemplateText } from '../utils/template-media.util';
import {
  FOLLOW_UP_DELAY_MS,
  FOLLOW_UP_LABEL_NAME,
  FOLLOW_UP_LOOKBACK_MESSAGES,
  buildFollowUpBodyParams,
  countBodyVariables,
  isFollowUpDue,
} from '../utils/follow-up.util';

const SETTINGS_ID = 'singleton';
// A sweep that was missed (e.g. server down) still catches replies this far back.
const CATCH_UP_WINDOW_MS = 24 * 60 * 60 * 1000;
// Caps the sends in one sweep; whatever is left goes out on the next one.
const MAX_FOLLOW_UPS_PER_SWEEP = 200;
// Candidates are read in pages, so ones that turn out not to be due (e.g. the last
// message was a broadcast) can't crowd out the ones that are.
const CANDIDATE_PAGE_SIZE = 200;
const MAX_TEMPLATE_VARIABLES = 1;
// An agent resolving the conversation means it's done: no follow-up.
const NOT_RESOLVED = { not: ConversationStatus.RESOLVED };

const TEMPLATE_SUMMARY_SELECT = { id: true, name: true, language: true, status: true, category: true } as const;

export interface AutoFollowUpSettingsInput {
  isEnabled: boolean;
  templateId: string | null;
}

interface PageCursor {
  lastMessageAt: Date;
  id: string;
}

/** A settings change the user has to fix (shown as-is, returned as 400). */
export class AutoFollowUpSettingsError extends Error {}

interface FollowUpCandidate {
  id: string;
  lastMessageAt: Date;
  contactId: string;
  contact: { phoneNumber: string; name: string | null };
}

class AutoFollowUpService {
  async getSettings() {
    const settings = await prisma.autoFollowUpSettings.findUnique({
      where: { id: SETTINGS_ID },
      include: { template: { select: TEMPLATE_SUMMARY_SELECT } },
    });
    return settings ?? {
      id: SETTINGS_ID,
      isEnabled: false,
      templateId: null,
      enabledAt: null,
      updatedAt: null,
      template: null,
    };
  }

  async updateSettings(input: AutoFollowUpSettingsInput, companyId: string) {
    if (input.isEnabled && !input.templateId) {
      throw new AutoFollowUpSettingsError('Pilih template sebelum mengaktifkan follow-up otomatis');
    }
    if (input.templateId) await this.assertUsableTemplate(input.templateId, companyId);

    const current = await prisma.autoFollowUpSettings.findUnique({ where: { id: SETTINGS_ID } });
    // Restart the clock only when switching on, so replies from before don't all get
    // followed up at once; saving again while on keeps it.
    const isSwitchingOn = input.isEnabled && !current?.isEnabled;
    const enabledAt = isSwitchingOn ? new Date() : current?.enabledAt ?? null;
    const data = { isEnabled: input.isEnabled, templateId: input.templateId, enabledAt };

    return prisma.autoFollowUpSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...data },
      update: data,
      include: { template: { select: TEMPLATE_SUMMARY_SELECT } },
    });
  }

  private async assertUsableTemplate(templateId: string, companyId: string): Promise<void> {
    const template = await prisma.messageTemplate.findFirst({ where: { id: templateId, companyId } });
    if (!template) throw new AutoFollowUpSettingsError('Template tidak ditemukan');
    if (template.status !== TemplateStatus.APPROVED) {
      throw new AutoFollowUpSettingsError('Hanya template yang sudah disetujui yang bisa dipakai');
    }
    if (countBodyVariables(template.components) > MAX_TEMPLATE_VARIABLES) {
      throw new AutoFollowUpSettingsError('Template follow-up hanya boleh punya satu variabel, {{1}}, yang diisi nama kontak');
    }
  }

  /**
   * Sends the follow-up template to every Inbound-labelled WhatsApp contact whose last
   * reply from us has gone unanswered for 2 hours, unless the conversation was resolved. Run on a schedule by the
   * auto-follow-up worker; returns how many conversations were followed up.
   */
  async runSweep(now: Date = new Date()): Promise<number> {
    const settings = await prisma.autoFollowUpSettings.findUnique({
      where: { id: SETTINGS_ID },
      include: { template: true },
    });
    if (!settings?.isEnabled || !settings.enabledAt) return 0;

    const { template } = settings;
    if (!template || template.status !== TemplateStatus.APPROVED) {
      console.error('[AutoFollowUp] Template is missing or no longer approved; skipping sweep');
      return 0;
    }

    let sentCount = 0;
    let after: PageCursor | undefined;
    while (sentCount < MAX_FOLLOW_UPS_PER_SWEEP) {
      const page = await this.findCandidates(now, settings.enabledAt, after);
      for (const candidate of page) {
        if (sentCount >= MAX_FOLLOW_UPS_PER_SWEEP) break;
        const isSent = await this.followUpIfDue(candidate, template, now, settings.enabledAt);
        if (isSent) sentCount += 1;
      }
      if (page.length < CANDIDATE_PAGE_SIZE) break;
      const last = page[page.length - 1];
      after = { lastMessageAt: last.lastMessageAt, id: last.id };
    }
    return sentCount;
  }

  private findCandidates(now: Date, enabledAt: Date, after?: PageCursor): Promise<FollowUpCandidate[]> {
    const silentSince = new Date(now.getTime() - FOLLOW_UP_DELAY_MS);
    const catchUpFrom = new Date(Math.max(enabledAt.getTime(), silentSince.getTime() - CATCH_UP_WINDOW_MS));

    return prisma.conversation.findMany({
      where: {
        status: NOT_RESOLVED,
        lastMessageDirection: MessageDirection.OUTBOUND,
        lastMessageAt: { gte: catchUpFrom, lte: silentSince },
        lastFollowUpAt: null,
        // Keyset paging on the values read earlier: a conversation followed up on the
        // previous page has a new lastMessageAt, so Prisma's row cursor would lose its place.
        ...(after && {
          OR: [
            { lastMessageAt: { gt: after.lastMessageAt } },
            { lastMessageAt: after.lastMessageAt, id: { gt: after.id } },
          ],
        }),
        contact: {
          channel: Channel.WHATSAPP,
          labels: { some: { label: { name: { equals: FOLLOW_UP_LABEL_NAME, mode: 'insensitive' } } } },
        },
      },
      select: { id: true, lastMessageAt: true, contactId: true, contact: { select: { phoneNumber: true, name: true } } },
      orderBy: [{ lastMessageAt: 'asc' }, { id: 'asc' }],
      take: CANDIDATE_PAGE_SIZE,
    });
  }

  private async followUpIfDue(
    candidate: FollowUpCandidate,
    template: MessageTemplate,
    now: Date,
    enabledAt: Date,
  ): Promise<boolean> {
    try {
      // Look across all of the contact's conversations: a newer conversation may hold a
      // customer message that this one doesn't.
      const recent = await prisma.message.findMany({
        where: { conversation: { contactId: candidate.contactId } },
        orderBy: { timestamp: 'desc' },
        take: FOLLOW_UP_LOOKBACK_MESSAGES,
        select: { conversationId: true, direction: true, timestamp: true, metadata: true },
      });
      // Send into the conversation the customer last talked in, not an older one.
      if (recent[0]?.conversationId !== candidate.id) return false;
      if (!isFollowUpDue(recent, now, enabledAt)) return false;

      // Claim the conversation first so an overlapping sweep can't send it twice.
      const claimed = await prisma.conversation.updateMany({
        where: { id: candidate.id, lastFollowUpAt: null, status: NOT_RESOLVED },
        data: { lastFollowUpAt: now },
      });
      if (claimed.count === 0) return false;

      return await this.sendFollowUp(candidate, template);
    } catch (err: unknown) {
      console.error(`[AutoFollowUp] Failed for conversation ${candidate.id}:`, err instanceof Error ? err.message : err);
      return false;
    }
  }

  /**
   * Sends the template and records it in the conversation. A failed send is recorded as
   * a FAILED message too, so agents can see it, and it is not retried — the
   * conversation stays claimed until the customer writes again. Returns false when the
   * customer wrote in the meantime and nothing was sent.
   */
  private async sendFollowUp(candidate: FollowUpCandidate, template: MessageTemplate): Promise<boolean> {
    const bodyParams = buildFollowUpBodyParams(countBodyVariables(template.components), candidate.contact.name);
    const variables = Object.fromEntries(bodyParams.map((value, i) => [String(i + 1), value]));
    const text = renderTemplateText(template.components, variables) || `[Follow-up] ${template.name}`;

    let waMessageId: string | undefined;
    let headerLink: string | undefined;
    let headerFormat: 'IMAGE' | 'VIDEO' | 'DOCUMENT' | undefined;
    let error: string | undefined;
    try {
      const { headerMedia, carouselCards } = await uploadTemplateMedia(template.components);
      headerLink = headerMedia?.link;
      headerFormat = headerMedia?.format;
      // The media upload can take a while: a customer who just wrote (which clears the
      // claim) or a conversation an agent just resolved must not get the follow-up.
      if (!(await this.isStillSendable(candidate.id))) return false;
      waMessageId = await whatsAppService.sendTemplateMessage({
        to: candidate.contact.phoneNumber,
        templateName: template.name,
        language: template.language,
        bodyParams,
        headerMedia,
        carouselCards,
      });
    } catch (err: unknown) {
      error = err instanceof Error ? err.message : 'Unknown error';
      console.error(`[AutoFollowUp] Send failed for conversation ${candidate.id}:`, error);
    }

    const message = await prisma.message.create({
      data: {
        conversationId: candidate.id,
        direction: MessageDirection.OUTBOUND,
        text,
        messageType: headerFormat ? MessageType[headerFormat] : MessageType.TEXT,
        mediaUrl: headerLink,
        status: error ? MessageStatus.FAILED : MessageStatus.SENT,
        metadata: { autoFollowUp: true, templateId: template.id, waMessageId, error } as Prisma.InputJsonValue,
      },
    });
    if (!error) {
      // Only while still claimed: if the customer wrote right after the send, their
      // message stays the conversation's last one so it still shows as awaiting a reply.
      await prisma.conversation.updateMany({
        where: { id: candidate.id, lastFollowUpAt: { not: null } },
        data: { lastMessageText: text, lastMessageAt: new Date(), lastMessageDirection: MessageDirection.OUTBOUND },
      });
    }

    io.emit('message_received', { conversationId: candidate.id, message });
    return !error;
  }

  private async isStillSendable(conversationId: string): Promise<boolean> {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { lastFollowUpAt: true, status: true },
    });
    return conversation?.lastFollowUpAt != null && conversation.status !== ConversationStatus.RESOLVED;
  }
}

export const autoFollowUpService = new AutoFollowUpService();
