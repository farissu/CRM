import { whatsAppService } from './whatsapp.service';
import { extractHeaderMedia, hasMediaHeader, extractCarouselCardsMedia, hasCarousel } from '../utils/template-media.util';

export interface UploadedHeaderMedia {
  format: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  id: string;
  link: string;
}

export interface UploadedCarouselCard {
  format: 'IMAGE' | 'VIDEO';
  id: string;
}

export interface UploadedTemplateMedia {
  headerMedia?: UploadedHeaderMedia;
  carouselCards?: UploadedCarouselCard[];
}

/**
 * Uploads a template's header and carousel media to WhatsApp so a single template
 * message can be sent — Meta rejects sends for a media template that omit them.
 * Throws if the template's media link isn't resolvable yet.
 */
export async function uploadTemplateMedia(components: unknown): Promise<UploadedTemplateMedia> {
  let headerMedia: UploadedHeaderMedia | undefined;
  if (hasMediaHeader(components)) {
    const resolved = extractHeaderMedia(components);
    if (!resolved) {
      throw new Error('Template header media link is not ready yet — open WhatsApp Templates to refresh it, then try again.');
    }
    const id = await whatsAppService.uploadMediaFromUrl(resolved.link, resolved.format);
    headerMedia = { format: resolved.format, id, link: resolved.link };
  }

  let carouselCards: UploadedCarouselCard[] | undefined;
  if (hasCarousel(components)) {
    const cardsMedia = extractCarouselCardsMedia(components);
    if (!cardsMedia) {
      throw new Error('Carousel card media link is not ready yet — open WhatsApp Templates to refresh it, then try again.');
    }
    carouselCards = await Promise.all(
      cardsMedia.map(async card => ({ format: card.format, id: await whatsAppService.uploadMediaFromUrl(card.link, card.format) }))
    );
  }

  return { headerMedia, carouselCards };
}
