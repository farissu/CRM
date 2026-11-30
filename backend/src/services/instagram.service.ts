import axios from 'axios';
import { dedupeCaseInsensitive } from '../utils/error-format.util';

import { GRAPH_API_URL } from '../config/graph';

interface SendMessageParams {
  to: string;
  text?: string;
  mediaUrl?: string;
  mediaType?: string;
}

interface MetaMessageResponse {
  recipient_id: string;
  message_id: string;
}

interface InstagramProfile {
  name?: string;
  username?: string;
}

const PROFILE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface MetaApiError {
  message?: string;
  code?: number;
  error_data?: { details?: string };
}

function formatMetaApiError(status: number, metaError: MetaApiError | undefined, fallback: string): string {
  const uniqueParts = dedupeCaseInsensitive([metaError?.message ?? fallback, metaError?.error_data?.details]);
  return `Meta API error ${status} (code: ${metaError?.code ?? 'unknown'}): ${uniqueParts.join(' — ')}`;
}

function resolveAttachmentType(mediaType?: string): 'image' | 'video' | 'audio' | 'file' {
  if (mediaType?.startsWith('image/')) return 'image';
  if (mediaType?.startsWith('video/')) return 'video';
  if (mediaType?.startsWith('audio/')) return 'audio';
  return 'file';
}

// Instagram Messaging API (Messenger Platform / Facebook Login flow): no message templates,
// no interactive buttons like WhatsApp's — replies are only accepted within 24h of the
// customer's last message (enforced by Meta, not by this service).
export class InstagramService {
  // Sends go through the Facebook Page linked to the Instagram account, authenticated with
  // that Page's access token. POSTing to /{ig-business-account-id}/messages is rejected by
  // Meta with "(#3) Application does not have the capability to make this API call".
  private get pageId(): string {
    return process.env.INSTAGRAM_PAGE_ID || '';
  }

  private get accessToken(): string {
    return process.env.INSTAGRAM_PAGE_ACCESS_TOKEN || '';
  }

  private profileCache = new Map<string, { name?: string; expiresAt: number }>();

  /**
   * Resolves an Instagram-scoped user ID (IGSID) to a display name ("Name (@username)").
   * Returns undefined on any failure so an inbound message is never dropped because
   * of a profile lookup; results are cached for 24h to avoid a Graph call per message.
   */
  async getDisplayName(igsid: string): Promise<string | undefined> {
    const cached = this.profileCache.get(igsid);
    if (cached && cached.expiresAt > Date.now()) return cached.name;
    if (!this.accessToken) return undefined;

    try {
      const { data } = await axios.get<InstagramProfile>(`${GRAPH_API_URL}/${igsid}`, {
        params: { fields: 'name,username' },
        headers: { Authorization: `Bearer ${this.accessToken}` },
        timeout: 5000,
      });
      const name = data.name && data.username
        ? `${data.name} (@${data.username})`
        : data.name || (data.username ? `@${data.username}` : undefined);
      this.profileCache.set(igsid, { name, expiresAt: Date.now() + PROFILE_CACHE_TTL_MS });
      return name;
    } catch (err: unknown) {
      const detail = axios.isAxiosError(err) ? JSON.stringify(err.response?.data?.error ?? err.message) : String(err);
      console.warn(`[instagram] profile lookup failed for ${igsid}: ${detail}`);
      return undefined;
    }
  }

  async sendMessage(params: SendMessageParams): Promise<string> {
    const { to, text, mediaUrl, mediaType } = params;

    if (!this.pageId || !this.accessToken) {
      throw new Error('Instagram credentials not configured. Set INSTAGRAM_PAGE_ID and INSTAGRAM_PAGE_ACCESS_TOKEN.');
    }

    const message = mediaUrl
      ? { attachment: { type: resolveAttachmentType(mediaType), payload: { url: mediaUrl, is_reusable: true } } }
      : { text: text ?? '' };

    const payload = {
      recipient: { id: to },
      message,
    };

    try {
      const response = await axios.post<MetaMessageResponse>(
        `${GRAPH_API_URL}/${this.pageId}/messages`,
        payload,
        { headers: { Authorization: `Bearer ${this.accessToken}`, 'Content-Type': 'application/json' } }
      );

      if (!response.data.message_id) {
        throw new Error('No message ID returned from Instagram API');
      }

      return response.data.message_id;
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response) {
        const metaError = err.response.data?.error;
        throw new Error(formatMetaApiError(err.response.status, metaError, err.message));
      }
      throw err;
    }
  }
}

export const instagramService = new InstagramService();
