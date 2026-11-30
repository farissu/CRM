'use client';

import React from 'react';
import { Image as ImageIcon, Video as VideoIcon, FileText, ExternalLink, Phone, Reply } from 'lucide-react';
import type { TemplateComponent } from '@/types';

interface TemplateMessagePreviewProps {
  components: TemplateComponent[];
  timestamp?: string;
  variables?: Record<string, string>;
}

const ICON_STROKE = 1.5;
const BUTTON_ROW_CLASS =
  'flex items-center justify-center gap-1.5 h-9 border-t border-line text-sm font-medium text-accent-strong';

function substituteVariables(text: string, variables?: Record<string, string>): string {
  if (!variables) return text;
  return text.replace(/\{\{(\d+)\}\}/g, (_, n: string) => variables[n] || `{{${n}}}`);
}

function MediaPlaceholder({ format, className }: { format?: string; className: string }) {
  return (
    <div className={`flex items-center justify-center bg-surface-raised rounded-lg text-ink-3 ${className}`}>
      {format === 'VIDEO' ? (
        <VideoIcon className="w-5 h-5" strokeWidth={ICON_STROKE} />
      ) : format === 'DOCUMENT' ? (
        <FileText className="w-5 h-5" strokeWidth={ICON_STROKE} />
      ) : (
        <ImageIcon className="w-5 h-5" strokeWidth={ICON_STROKE} />
      )}
    </div>
  );
}

/** The template content as the customer sees it. The caller supplies the bubble around it. */
export default function TemplateMessagePreview({ components, timestamp, variables }: TemplateMessagePreviewProps) {
  const header = components.find(c => c.type === 'HEADER');
  const body = components.find(c => c.type === 'BODY');
  const footer = components.find(c => c.type === 'FOOTER');
  const buttons = components.find(c => c.type === 'BUTTONS');
  const carousel = components.find(c => c.type === 'CAROUSEL');

  const headerMediaUrl = header?.format && header.format !== 'TEXT' ? header.example?.header_handle?.[0] : undefined;
  const isResolvableMediaUrl = Boolean(headerMediaUrl?.startsWith('http'));

  return (
    <>
      {header?.format && header.format !== 'TEXT' && (
        <div className="mb-2">
          {isResolvableMediaUrl && header.format === 'IMAGE' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={headerMediaUrl} alt="" className="w-full rounded-lg max-h-52 object-cover" />
          )}
          {isResolvableMediaUrl && header.format === 'VIDEO' && (
            <video src={headerMediaUrl} className="w-full rounded-lg max-h-52" controls />
          )}
          {(!isResolvableMediaUrl || header.format === 'DOCUMENT') && <MediaPlaceholder format={header.format} className="h-24" />}
        </div>
      )}
      {header?.format === 'TEXT' && header.text && <p className="font-medium text-ink text-sm mb-1">{header.text}</p>}
      <p className="text-sm text-ink whitespace-pre-wrap leading-5">{body?.text ? substituteVariables(body.text, variables) : ''}</p>
      {footer?.text && <p className="text-xs text-ink-3 mt-2">{footer.text}</p>}
      {timestamp && <p className="text-right font-mono text-[11px] tnum text-ink-3 mt-1">{timestamp}</p>}
      {buttons?.buttons && buttons.buttons.length > 0 && (
        <div className="mt-2 -mb-1">
          {buttons.buttons.map((b, i) =>
            b.type === 'URL' && b.url ? (
              <a key={i} href={b.url} target="_blank" rel="noopener noreferrer" className={`${BUTTON_ROW_CLASS} hover:bg-surface-page transition-colors duration-150`}>
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                {b.text}
              </a>
            ) : b.type === 'PHONE_NUMBER' && b.phone_number ? (
              <a key={i} href={`tel:${b.phone_number}`} className={`${BUTTON_ROW_CLASS} hover:bg-surface-page transition-colors duration-150`}>
                <Phone className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                {b.text}
              </a>
            ) : (
              <div key={i} className={BUTTON_ROW_CLASS}>
                <Reply className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                {b.text}
              </div>
            )
          )}
        </div>
      )}
      {carousel?.cards && carousel.cards.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 mt-3 -mx-1 px-1">
          {carousel.cards.map((card, i) => {
            const cardHeader = card.components.find(cc => cc.type === 'HEADER');
            const cardBody = card.components.find(cc => cc.type === 'BODY');
            const cardButtons = card.components.find(cc => cc.type === 'BUTTONS');
            const cardMediaUrl = cardHeader?.format && cardHeader.format !== 'TEXT' ? cardHeader.example?.header_handle?.[0] : undefined;
            const cardMediaResolvable = Boolean(cardMediaUrl?.startsWith('http'));
            return (
              <div key={i} className="shrink-0 w-36 border border-line rounded-lg overflow-hidden bg-white">
                <div className="h-20 bg-surface-raised flex items-center justify-center">
                  {cardMediaResolvable && cardHeader?.format === 'IMAGE' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cardMediaUrl} alt="" className="w-full h-full object-cover" />
                  ) : cardMediaResolvable && cardHeader?.format === 'VIDEO' ? (
                    <video src={cardMediaUrl} className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-ink-3" strokeWidth={ICON_STROKE} />
                  )}
                </div>
                <div className="p-2">
                  <p className="text-xs text-ink line-clamp-2">{cardBody?.text || `Kartu ${i + 1}`}</p>
                  {cardButtons?.buttons?.[0]?.text && (
                    <p className="text-xs text-accent-strong font-medium truncate mt-1">{cardButtons.buttons[0].text}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
