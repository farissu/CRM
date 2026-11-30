import { Request, Response } from 'express';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import { MessageStatus, Channel } from '@prisma/client';
import { dedupeCaseInsensitive } from '../utils/error-format.util';
import { messageService } from '../services/message.service';
import { instagramService } from '../services/instagram.service';
import { templateService, TemplateWebhookValue } from '../services/template.service';
import { mediaService } from '../services/media.service';
import { storageService } from '../services/storage.service';
import { GCS_FOLDER_PREFIX } from '../config/storage';
import { GRAPH_API_URL } from '../config/graph';
import prisma from '../config/database';

const MESSAGE_TYPE_BY_MIME_PREFIX: Array<[string, string]> = [
  ['image/', 'image'],
  ['video/', 'video'],
  ['audio/', 'audio'],
];

function resolveMessageTypeFromMime(mimeType: string): string {
  const match = MESSAGE_TYPE_BY_MIME_PREFIX.find(([prefix]) => mimeType.startsWith(prefix));
  return match?.[1] ?? 'document';
}

interface WhatsAppContact {
  wa_id: string;
  profile?: { name?: string };
}

interface WhatsAppMediaPayload {
  id: string;
  mime_type?: string;
  caption?: string;
  filename?: string;
}

interface WhatsAppLocation {
  latitude: number | string;
  longitude: number | string;
  name?: string;
  address?: string;
  url?: string;
}

interface WhatsAppSharedContact {
  name?: { formatted_name?: string; first_name?: string; last_name?: string };
  phones?: Array<{ phone?: string; wa_id?: string; type?: string }>;
}

interface WhatsAppMessage {
  id: string;
  from: string;
  type: string;
  timestamp?: string;
  text?: { body: string };
  image?: WhatsAppMediaPayload;
  video?: WhatsAppMediaPayload;
  document?: WhatsAppMediaPayload;
  audio?: WhatsAppMediaPayload;
  sticker?: WhatsAppMediaPayload;
  button?: { text: string };
  interactive?: { button_reply?: { title: string }; list_reply?: { title: string } };
  context?: { id: string };
  reaction?: { message_id: string; emoji?: string };
  location?: WhatsAppLocation;
  contacts?: WhatsAppSharedContact[];
  order?: {
    catalog_id: string;
    text?: string;
    product_items: Array<{ product_retailer_id: string; quantity: string; item_price: string; currency: string }>;
  };
}

function extractContactName(contacts: WhatsAppContact[] | undefined, from: string): string {
  if (!contacts) return from;
  const match = contacts.find(c => c.wa_id === from);
  return match?.profile?.name ?? from;
}

function formatLocation(location: WhatsAppLocation): string {
  const { name, address, url } = location;
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  const hasCoordinates = Number.isFinite(latitude) && Number.isFinite(longitude);
  const mapsLink = hasCoordinates ? `https://maps.google.com/?q=${latitude},${longitude}` : '';
  return ['📍 Lokasi', name, address, url, mapsLink].filter(Boolean).join('\n');
}

function formatSharedContact(contact: WhatsAppSharedContact): string {
  const { formatted_name, first_name, last_name } = contact.name ?? {};
  const name = formatted_name || [first_name, last_name].filter(Boolean).join(' ') || 'Tanpa nama';
  const phones = (contact.phones ?? [])
    .filter(p => p.phone || p.wa_id)
    .map(p => (p.type ? `${p.phone || p.wa_id} (${p.type})` : `${p.phone || p.wa_id}`));
  return [`👤 ${name}`, ...phones].join('\n');
}

function formatContacts(contacts: WhatsAppSharedContact[]): string {
  return ['📇 Kontak', ...contacts.map(formatSharedContact)].join('\n\n');
}

async function extractMediaContent(message: WhatsAppMessage): Promise<{
  text: string;
  mediaUrl?: string;
  mediaType?: string;
  fileName?: string;
  caption?: string;
}> {
  const type = message.type;

  async function downloadOrFallback(payload: WhatsAppMediaPayload): Promise<string> {
    try {
      return await mediaService.downloadAndSave(payload.id, payload.mime_type);
    } catch {
      return payload.id;
    }
  }

  if (type === 'text' && message.text) {
    return { text: message.text.body };
  }

  if (type === 'image' && message.image) {
    const { mime_type, caption } = message.image;
    return { text: caption ?? '', mediaUrl: await downloadOrFallback(message.image), mediaType: mime_type, caption };
  }

  if (type === 'video' && message.video) {
    const { mime_type, caption } = message.video;
    return { text: caption ?? '', mediaUrl: await downloadOrFallback(message.video), mediaType: mime_type, caption };
  }

  if (type === 'document' && message.document) {
    const { mime_type, caption, filename } = message.document;
    return { text: caption ?? '', mediaUrl: await downloadOrFallback(message.document), mediaType: mime_type, fileName: filename, caption };
  }

  if (type === 'audio' && message.audio) {
    return { text: '', mediaUrl: await downloadOrFallback(message.audio), mediaType: message.audio.mime_type };
  }

  if (type === 'sticker' && message.sticker) {
    return { text: '', mediaUrl: await downloadOrFallback(message.sticker), mediaType: message.sticker.mime_type };
  }

  if (type === 'button' && message.button) {
    return { text: message.button.text };
  }

  if (type === 'interactive' && message.interactive) {
    const title = message.interactive.button_reply?.title ?? message.interactive.list_reply?.title ?? '';
    return { text: title };
  }

  if (type === 'location' && message.location) {
    return { text: formatLocation(message.location) };
  }

  if (type === 'contacts' && message.contacts?.length) {
    return { text: formatContacts(message.contacts) };
  }

  if (type === 'order' && message.order) {
    const items = message.order.product_items || [];
    const itemCount = items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
    const total = items.reduce((sum, i) => sum + (Number(i.item_price) || 0) * (Number(i.quantity) || 1), 0);
    const priceText = total ? ` (estimasi Rp ${total.toLocaleString('id-ID')})` : '';
    const note = message.order.text ? `\n${message.order.text}` : '';
    return { text: `🛒 Pesan via katalog — ${itemCount} item${priceText}${note}` };
  }

  return { text: '📎 Unsupported message' };
}

interface WhatsAppStatus {
  id: string;
  status: string;
  errors?: Array<{ code: number; title: string; message?: string; error_data?: { details?: string } }>;
}

const WA_STATUS_MAP: Record<string, MessageStatus> = {
  sent: MessageStatus.SENT,
  delivered: MessageStatus.DELIVERED,
  read: MessageStatus.READ,
  failed: MessageStatus.FAILED,
};

async function processWhatsAppStatus(status: WhatsAppStatus) {
  let errorReason: string | undefined;
  if (status.errors?.length) {
    const err = status.errors[0];
    // Meta often repeats the same generic text in title/message/error_data.details (e.g.
    // "Message undeliverable" x3) — the actually-useful specifics, like "User's number
    // is part of an experiment...", only show up when Meta bothers to populate
    // error_data.details distinctly. Dedupe rather than showing the same phrase 3 times,
    // and always lead with the numeric code so it's identifiable/searchable.
    const uniqueParts = dedupeCaseInsensitive([err.title, err.message, err.error_data?.details]);
    errorReason = `Error ${err.code}: ${uniqueParts.join(' — ')}`;
    console.error(`[WhatsApp] Delivery failed for message ${status.id}:`, JSON.stringify(status.errors));
  }

  const mapped = WA_STATUS_MAP[status.status];
  if (!mapped) return;

  await messageService.updateMessageStatusByWaId(status.id, mapped, errorReason);
}

async function processWhatsAppMessage(message: WhatsAppMessage, contacts: WhatsAppContact[] | undefined) {
  if (!message.from) return;

  if (message.type === 'reaction' && message.reaction) {
    await messageService.applyInboundReaction(message.reaction.message_id, message.reaction.emoji ?? '');
    return;
  }

  const timestamp = message.timestamp ? parseInt(message.timestamp) * 1000 : Date.now();
  const { text, mediaUrl, mediaType, fileName, caption } = await extractMediaContent(message);
  const contactName = extractContactName(contacts, message.from);

  await messageService.receiveMessage({
    phoneNumber: message.from,
    text,
    contactName,
    timestamp: new Date(timestamp),
    messageType: message.type,
    externalId: message.id,
    mediaUrl,
    mediaType,
    fileName,
    caption,
    quotedExternalId: message.context?.id,
  });
}

interface InstagramAttachment {
  type: string;
  payload?: { url?: string };
}

interface InstagramMessage {
  mid: string;
  text?: string;
  attachments?: InstagramAttachment[];
}

interface InstagramMessagingEvent {
  sender: { id: string };
  recipient: { id: string };
  timestamp?: number;
  message?: InstagramMessage;
}

const INSTAGRAM_ATTACHMENT_TYPE_MAP: Record<string, string> = {
  image: 'image',
  video: 'video',
  audio: 'audio',
  file: 'document',
};

async function processInstagramMessage(event: InstagramMessagingEvent) {
  const { sender, message } = event;
  if (!sender?.id || !message) return;

  const attachment = message.attachments?.[0];
  const messageType = attachment ? INSTAGRAM_ATTACHMENT_TYPE_MAP[attachment.type] ?? 'document' : 'text';

  // Instagram attachment URLs (lookaside CDN) expire, so archive the file in our own
  // storage like WhatsApp media; fall back to the raw URL if the download fails.
  let mediaUrl = attachment?.payload?.url;
  let mediaType: string | undefined;
  if (mediaUrl && attachment && INSTAGRAM_ATTACHMENT_TYPE_MAP[attachment.type]) {
    try {
      const saved = await mediaService.downloadFromUrlAndSave(mediaUrl);
      mediaUrl = saved.objectPath;
      mediaType = saved.mimeType;
    } catch (err: unknown) {
      console.warn(`[instagram] media download failed for ${message.mid}: ${err instanceof Error ? err.message : err}`);
    }
  }

  const contactName = await instagramService.getDisplayName(sender.id);

  await messageService.receiveMessage({
    phoneNumber: sender.id,
    text: message.text ?? '',
    contactName,
    timestamp: event.timestamp ? new Date(event.timestamp) : undefined,
    messageType,
    externalId: message.mid,
    mediaUrl,
    mediaType,
    channel: Channel.INSTAGRAM,
  });
}

async function forwardToWebhook(payload: unknown) {
  try {
    const companies = await prisma.company.findMany({
      where: { webhookUrl: { not: null } },
      select: { webhookUrl: true },
    });
    await Promise.allSettled(
      companies
        .filter(c => c.webhookUrl)
        .map(c => axios.post(c.webhookUrl!, payload, { timeout: 5000 }))
    );
  } catch {
    // forwarding failure must not affect the main flow
  }
}

export class MessageController {
  async getMessages(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { page = '1', limit = '50', mergeHistory } = req.query;
      const result = await messageService.getMessages(id, parseInt(page as string), parseInt(limit as string), mergeHistory === 'true');
      res.json(result);
    } catch (err: unknown) {
      res.status(500).json({ error: 'Failed to fetch messages', message: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  async sendMessage(req: Request, res: Response) {
    try {
      const { conversationId, text, senderId, messageType, mediaUrl, mediaType, fileName, fileSize, caption, quotedMessageId } = req.body;
      const message = await messageService.sendMessage({
        conversationId,
        text,
        senderId,
        messageType,
        mediaUrl,
        mediaType,
        fileName,
        fileSize,
        caption,
        quotedMessageId,
      });
      res.status(201).json(message);
    } catch (err: unknown) {
      res.status(500).json({ error: 'Failed to send message', message: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  async reactToMessage(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { emoji } = req.body as { emoji: string };
      const message = await messageService.reactToMessage(id, emoji, { id: req.user!.id, name: req.user!.name });
      res.json(message);
    } catch (err: unknown) {
      res.status(500).json({ error: 'Failed to react to message', message: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  async sendExternalMessage(req: Request, res: Response) {
    try {
      const { to, text, contactName, mediaUrl, mediaType, messageType, caption, fileName, buttons } = req.body as {
        to: string; text?: string; contactName?: string;
        mediaUrl?: string; mediaType?: string; messageType?: string; caption?: string; fileName?: string;
        buttons?: Array<{ id: string; title: string }>;
      };
      const message = await messageService.sendMessageByPhone({
        phoneNumber: to, text, contactName, mediaUrl, mediaType, messageType, caption, fileName, buttons,
      });
      res.status(201).json(message);
    } catch (err: unknown) {
      res.status(500).json({ error: 'Failed to send message', message: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  verifyWebhook(req: Request, res: Response) {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode === 'subscribe' && token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
      res.status(200).send(challenge);
    } else {
      res.status(403).json({ error: 'Forbidden' });
    }
  }

  async handleWebhook(req: Request, res: Response) {
    try {
      const body = req.body;

      if (body.entry && Array.isArray(body.entry)) {
        for (const entry of body.entry) {
          for (const change of entry.changes ?? []) {
            const value = change.value;
            await templateService.applyWebhookUpdate(change.field, value as TemplateWebhookValue);
            for (const message of value.messages ?? []) {
              await processWhatsAppMessage(message as WhatsAppMessage, value.contacts);
            }
            for (const status of value.statuses ?? []) {
              await processWhatsAppStatus(status as WhatsAppStatus);
            }
          }
        }
      } else if (body.from && body.text) {
        await messageService.receiveMessage({
          phoneNumber: body.from,
          text: body.text,
          contactName: body.name,
          timestamp: body.timestamp ? new Date(body.timestamp) : undefined,
        });
      } else if (body.body?.messages) {
        for (const message of body.body.messages) {
          if (!message.from) continue;
          const text = message.type === 'text' ? message.text?.body ?? '' : '';
          const contactName = extractContactName(body.body.contacts, message.from);
          await messageService.receiveMessage({
            phoneNumber: message.from,
            text,
            contactName,
            timestamp: message.timestamp ? new Date(parseInt(message.timestamp) * 1000) : undefined,
          });
        }
      }

      // Forward to company webhookUrl (e.g. n8n) if configured
      void forwardToWebhook(body);

      res.status(200).json({ success: true });
    } catch (err: unknown) {
      res.status(500).json({ error: 'Failed to process webhook', message: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  verifyInstagramWebhook(req: Request, res: Response) {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode === 'subscribe' && token === process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN) {
      res.status(200).send(challenge);
    } else {
      res.status(403).json({ error: 'Forbidden' });
    }
  }

  async handleInstagramWebhook(req: Request, res: Response) {
    try {
      const body = req.body;

      if (Array.isArray(body.entry)) {
        for (const entry of body.entry) {
          for (const event of entry.messaging ?? []) {
            // Meta echoes back messages this account itself sent (e.g. sent from the
            // native Instagram app) — those aren't inbound customer messages.
            if (event.message?.is_echo) continue;
            await processInstagramMessage(event as InstagramMessagingEvent);
          }
        }
      }

      res.status(200).json({ success: true });
    } catch (err: unknown) {
      res.status(500).json({ error: 'Failed to process webhook', message: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  getChannelsStatus(_req: Request, res: Response) {
    res.json({
      whatsapp: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN),
      instagram: Boolean(process.env.INSTAGRAM_PAGE_ID && process.env.INSTAGRAM_PAGE_ACCESS_TOKEN),
    });
  }

  async uploadMedia(req: Request, res: Response) {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'file is required' });
      return;
    }

    try {
      // WhatsApp Cloud API rejects WebP for regular image messages, so convert to JPEG.
      const isWebp = file.mimetype === 'image/webp';
      const buffer = isWebp ? await sharp(file.buffer).jpeg().toBuffer() : file.buffer;
      const mimeType = isWebp ? 'image/jpeg' : file.mimetype;

      const objectPath = await storageService.uploadBuffer(buffer, mimeType);
      res.status(201).json({
        mediaUrl: objectPath,
        mediaType: mimeType,
        messageType: resolveMessageTypeFromMime(mimeType),
        fileName: file.originalname,
        fileSize: buffer.length,
      });
    } catch (err: unknown) {
      res.status(500).json({ error: 'Failed to upload media', message: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  async getGcsMedia(req: Request, res: Response) {
    const token = (req.query.token as string | undefined) ?? req.headers.authorization?.replace('Bearer ', '');
    if (!token) { res.status(401).json({ error: 'Unauthorized' }); return; }

    try {
      jwt.verify(token, process.env.JWT_SECRET!);
    } catch {
      res.status(401).json({ error: 'Invalid token' }); return;
    }

    const objectPath = req.params.objectPath;
    if (!objectPath || !objectPath.startsWith(GCS_FOLDER_PREFIX)) {
      res.status(400).json({ error: 'Invalid media path' }); return;
    }

    try {
      const filename = req.query.filename as string | undefined;
      const signedUrl = await storageService.getSignedUrl(objectPath, filename);
      res.redirect(signedUrl);
    } catch {
      res.status(404).json({ error: 'Media not found or expired' });
    }
  }

  async getMedia(req: Request, res: Response) {
    const token = (req.query.token as string | undefined) ?? req.headers.authorization?.replace('Bearer ', '');
    if (!token) { res.status(401).json({ error: 'Unauthorized' }); return; }

    try {
      jwt.verify(token, process.env.JWT_SECRET!);
    } catch {
      res.status(401).json({ error: 'Invalid token' }); return;
    }

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    if (!accessToken) { res.status(500).json({ error: 'WhatsApp not configured' }); return; }

    try {
      const metaRes = await axios.get<{ url: string; mime_type: string }>(
        `${GRAPH_API_URL}/${req.params.mediaId}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const { url, mime_type } = metaRes.data;
      const mediaRes = await axios.get<NodeJS.ReadableStream>(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        responseType: 'stream',
      });
      res.setHeader('Content-Type', mime_type || 'application/octet-stream');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      mediaRes.data.pipe(res);
    } catch {
      res.status(404).json({ error: 'Media not found or expired' });
    }
  }
}

export const messageController = new MessageController();
