import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { Check, CheckCheck, Image as ImageIcon, FileText, Video, Music, Download, X, ExternalLink, MoreVertical, Reply, Smile } from 'lucide-react';
import type { Message } from '@/types';
import { messageApi } from '@/lib/api';
import { QUICK_REACTIONS } from '@/lib/emojiData';
import clsx from 'clsx';

interface MessageBubbleProps {
  message: Message;
  onReply?: (message: Message) => void;
}

const ICON_STROKE = 1.5;

function ReactionBadge({ reactions }: { reactions: Message['reactions'] }) {
  if (!reactions || reactions.length === 0) return null;
  const title = reactions
    .map(r => `${r.by === 'AGENT' ? (r.agentName || 'Agent') : 'Pelanggan'}: ${r.emoji}`)
    .join(', ');
  return (
    <div
      title={title}
      className="absolute -bottom-3 right-2 bg-white border border-line rounded-full px-1.5 h-6 flex items-center gap-0.5 text-sm leading-none"
    >
      {reactions.map((r, i) => <span key={i}>{r.emoji}</span>)}
    </div>
  );
}

const MEDIA_PREVIEW: Record<string, { label: string; Icon: typeof ImageIcon }> = {
  IMAGE: { label: 'Foto', Icon: ImageIcon },
  VIDEO: { label: 'Video', Icon: Video },
  DOCUMENT: { label: 'Dokumen', Icon: FileText },
  AUDIO: { label: 'Audio', Icon: Music },
  STICKER: { label: 'Stiker', Icon: Smile },
};

function QuotedPreviewBody({ quoted }: { quoted: NonNullable<Message['quotedMessage']> }) {
  const text = quoted.text || quoted.caption;
  if (text) return <>{text}</>;
  const media = MEDIA_PREVIEW[quoted.messageType];
  if (!media) return null;
  return (
    <span className="inline-flex items-center gap-1">
      <media.Icon className="w-3.5 h-3.5 text-ink-3" strokeWidth={ICON_STROKE} />
      {media.label}
    </span>
  );
}

interface QuotedMessagePreviewProps {
  quoted: NonNullable<Message['quotedMessage']>;
  /** True inside the gradient agent bubble. */
  isOnGradient?: boolean;
}

function QuotedMessagePreview({ quoted, isOnGradient = false }: QuotedMessagePreviewProps) {
  return (
    <div
      className={clsx(
        'mb-2 rounded-md border-l-2 px-2 py-1',
        isOnGradient ? 'border-white/70 bg-white/15' : 'border-accent bg-black/[0.03]'
      )}
    >
      <p className={clsx('text-xs font-medium', isOnGradient ? 'text-white' : 'text-accent-strong')}>
        {quoted.direction === 'OUTBOUND' ? (quoted.sender?.name || 'Anda') : 'Pelanggan'}
      </p>
      <p className={clsx('text-xs truncate', isOnGradient ? 'text-white/85' : 'text-ink-2')}>
        <QuotedPreviewBody quoted={quoted} />
      </p>
    </div>
  );
}

interface MessageMenuProps {
  menuRef: React.RefObject<HTMLDivElement>;
  showMenu: boolean;
  setShowMenu: (show: boolean) => void;
  onReply?: () => void;
  onReact: (emoji: string) => void;
}

function MessageMenu({ menuRef, showMenu, setShowMenu, onReply, onReact }: MessageMenuProps) {
  return (
    <div ref={menuRef} className="relative self-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
      <button
        onClick={() => setShowMenu(!showMenu)}
        className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-surface-raised text-ink-3 transition-colors duration-150"
        aria-label="Opsi pesan"
      >
        <MoreVertical className="w-4 h-4" strokeWidth={ICON_STROKE} />
      </button>
      {showMenu && (
        <div className="absolute z-20 top-full right-0 mt-1 w-48 bg-white border border-line rounded-xl shadow-float p-1">
          <div className="flex items-center justify-between px-1 pb-1 mb-1 border-b border-line">
            {QUICK_REACTIONS.map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(emoji)}
                className="w-7 h-7 flex items-center justify-center rounded-md text-base hover:bg-surface-raised transition-colors duration-150"
                aria-label={`Beri reaksi ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
          {onReply && (
            <button
              onClick={onReply}
              className="w-full flex items-center gap-2 text-left h-9 px-3 rounded-lg text-sm text-ink hover:bg-surface-raised transition-colors duration-150"
            >
              <Reply className="w-4 h-4 text-ink-3" strokeWidth={ICON_STROKE} />
              Balas
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Older rows stored these fallback strings as the message text for media without a caption.
// They are data, not interface copy, so they must stay byte-for-byte as stored.
const LEGACY_MEDIA_FALLBACK_TEXT = new Set(['📷 Image', '🎥 Video', '🎵 Audio', '✨ Sticker']);

export default function MessageBubble({ message, onReply }: MessageBubbleProps) {
  const isOutbound = message.direction === 'OUTBOUND';
  const timestamp = format(new Date(message.timestamp), 'HH:mm');
  const hasMedia = message.messageType !== 'TEXT' && message.mediaUrl;
  // Agent text bubbles carry the Biru Senja gradient; media bubbles stay light for their inner cards.
  const isGradient = isOutbound && !hasMedia;
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  const handleReact = async (emoji: string) => {
    setShowMenu(false);
    const mine = message.reactions?.find(r => r.by === 'AGENT');
    const nextEmoji = mine?.emoji === emoji ? '' : emoji;
    try {
      await messageApi.reactToMessage(message.id, nextEmoji);
    } catch {
      alert('Gagal mengirim reaksi');
    }
  };

  const body = message.text || message.caption;
  const showBody = Boolean(body) && !LEGACY_MEDIA_FALLBACK_TEXT.has(body as string);
  const hasReactions = Boolean(message.reactions?.length);

  return (
    <div
      className={clsx(
        'group flex items-center gap-1',
        hasReactions ? 'mb-5' : 'mb-2',
        isOutbound ? 'justify-end' : 'justify-start'
      )}
    >
      {isOutbound && (
        <MessageMenu
          menuRef={menuRef}
          showMenu={showMenu}
          setShowMenu={setShowMenu}
          onReact={handleReact}
        />
      )}
      <div
        className={clsx(
          'relative max-w-[85%] md:max-w-[70%] rounded-xl border',
          hasMedia ? 'overflow-hidden p-0' : 'px-3 py-2',
          isGradient && 'bg-grad-bubble border-transparent text-white rounded-tr-sm',
          isOutbound && !isGradient && 'bg-accent-soft border-accent/15 text-ink rounded-tr-sm',
          !isOutbound && 'bg-white border-line text-ink rounded-tl-sm'
        )}
      >
        <ReactionBadge reactions={message.reactions} />

        {/* Sender name for outbound messages */}
        {isOutbound && message.sender && (
          <div className={clsx('text-xs mb-1', isGradient ? 'text-white/75' : 'text-ink-3', hasMedia && 'px-3 pt-2')}>
            {message.sender.name}
          </div>
        )}

        {/* Quoted reply preview */}
        {message.quotedMessage && (
          <div className={hasMedia ? 'px-3 pt-2' : ''}>
            <QuotedMessagePreview quoted={message.quotedMessage} isOnGradient={isGradient} />
          </div>
        )}

        {/* Media Content */}
        {hasMedia && <MediaContent message={message} />}

        {/* Text/Caption — hide legacy media-type fallback labels */}
        {showBody && (
          <div className={hasMedia ? 'px-3 pt-2' : ''}>
            <p className={clsx('text-sm whitespace-pre-wrap break-words leading-[22px]', isGradient ? 'text-white' : 'text-ink')}>
              {body}
            </p>
          </div>
        )}

        {/* Interactive cta_url button (e.g. CSAT/rating link) */}
        {message.metadata?.interactive?.buttonUrl && (
          <div className={hasMedia ? 'px-3 pt-2' : 'mt-2'}>
            <a
              href={message.metadata.interactive.buttonUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 h-9 rounded-lg bg-white border border-line px-3 text-sm font-medium text-accent-strong hover:bg-surface-raised transition-colors duration-150"
            >
              <ExternalLink className="w-4 h-4" strokeWidth={ICON_STROKE} />
              {message.metadata.interactive.buttonText || 'Buka link'}
            </a>
          </div>
        )}

        {/* Interactive quick-reply buttons */}
        {message.metadata?.interactive?.type === 'buttons' && !!message.metadata.interactive.buttons?.length && (
          <div className={clsx('flex flex-col gap-1', hasMedia ? 'px-3 pt-2' : 'mt-2')}>
            {message.metadata.interactive.buttons.map((button) => (
              <div
                key={button.id}
                className="flex items-center justify-center h-9 rounded-lg bg-white border border-line px-3 text-sm font-medium text-accent-strong"
              >
                {button.title}
              </div>
            ))}
          </div>
        )}

        {/* Timestamp and Status */}
        <div
          className={clsx(
            'flex items-center gap-1 justify-end',
            hasMedia ? 'px-3 pt-1 pb-2' : 'mt-1'
          )}
        >
          <span className={clsx('font-mono text-[11px] leading-4 tnum', isGradient ? 'text-white/70' : 'text-ink-3')}>{timestamp}</span>
          {isOutbound && (
            <MessageStatus status={message.status} isOnGradient={isGradient} />
          )}
        </div>
      </div>
      {!isOutbound && (
        <MessageMenu
          menuRef={menuRef}
          showMenu={showMenu}
          setShowMenu={setShowMenu}
          onReply={onReply ? () => { onReply(message); setShowMenu(false); } : undefined}
          onReact={handleReact}
        />
      )}
    </div>
  );
}

interface MediaContentProps {
  message: Message;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

function resolveMediaUrl(mediaUrl: string, downloadFileName?: string): string {
  const token = typeof window !== 'undefined' ? encodeURIComponent(localStorage.getItem('token') ?? '') : '';
  const filenameParam = downloadFileName ? `&filename=${encodeURIComponent(downloadFileName)}` : '';
  if (mediaUrl.startsWith('/uploads/')) return `${API_URL}${mediaUrl}?token=${token}${filenameParam}`;
  if (mediaUrl.startsWith('http')) return mediaUrl;
  if (mediaUrl.includes('/')) return `${API_URL}/api/messages/gcs-media/${mediaUrl}?token=${token}${filenameParam}`;
  return `${API_URL}/api/messages/media/${mediaUrl}?token=${token}${filenameParam}`;
}

interface ImageLightboxProps {
  src: string;
  alt: string;
  onClose: () => void;
}

function ImageLightbox({ src, alt, onClose }: ImageLightboxProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 cursor-zoom-out"
      onClick={onClose}
    >
      <button
        onClick={onClose}
        className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors duration-150"
        aria-label="Tutup"
      >
        <X className="w-5 h-5" strokeWidth={ICON_STROKE} />
      </button>
      <img
        src={src}
        alt={alt}
        className="max-w-full max-h-full object-contain rounded-lg cursor-default"
        onClick={(e) => e.stopPropagation()}
      />
    </div>,
    document.body
  );
}

function MediaUnavailable({ icon }: { icon: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center h-32 bg-surface-raised">
      <div className="text-center">
        {icon}
        <p className="text-xs text-ink-3 mt-1">Media tidak tersedia</p>
      </div>
    </div>
  );
}

function MediaContent({ message }: MediaContentProps) {
  const { messageType, mediaUrl } = message;
  const [failed, setFailed] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  if (!mediaUrl) return null;

  const src = resolveMediaUrl(mediaUrl);

  if (messageType === 'IMAGE') {
    return (
      <div className="relative bg-surface-raised">
        {failed ? (
          <MediaUnavailable icon={<ImageIcon className="w-6 h-6 text-ink-3 mx-auto" strokeWidth={ICON_STROKE} />} />
        ) : (
          <img
            src={src}
            alt={message.caption || 'Foto'}
            className="max-w-full max-h-80 object-contain block cursor-zoom-in"
            onError={() => setFailed(true)}
            onClick={() => setIsLightboxOpen(true)}
          />
        )}
        {isLightboxOpen && (
          <ImageLightbox src={src} alt={message.caption || 'Image'} onClose={() => setIsLightboxOpen(false)} />
        )}
      </div>
    );
  }

  if (messageType === 'VIDEO') {
    return (
      <div className="relative bg-black">
        {failed ? (
          <MediaUnavailable icon={<Video className="w-6 h-6 text-ink-3 mx-auto" strokeWidth={ICON_STROKE} />} />
        ) : (
          <video
            src={src}
            controls
            className="max-w-full max-h-80 block"
            onError={() => setFailed(true)}
          />
        )}
      </div>
    );
  }

  if (messageType === 'DOCUMENT') {
    return (
      <div className="p-2">
        <div className="flex items-center gap-3 rounded-lg bg-white border border-line p-2 min-w-[240px]">
          <div className="w-10 h-10 rounded-md bg-surface-raised flex items-center justify-center flex-shrink-0">
            <FileText className="w-5 h-5 text-ink-2" strokeWidth={ICON_STROKE} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-ink truncate">
              {message.fileName || 'Dokumen'}
            </p>
            <p className="font-mono text-[11px] text-ink-3 tnum">
              {message.fileSize ? `${(message.fileSize / 1024).toFixed(1)} KB` : 'File'}
            </p>
          </div>
          <a
            href={resolveMediaUrl(mediaUrl, message.fileName || 'document')}
            download={message.fileName || 'document'}
            className="w-9 h-9 flex items-center justify-center hover:bg-surface-raised rounded-md transition-colors duration-150 flex-shrink-0"
            aria-label="Unduh"
          >
            <Download className="w-4 h-4 text-ink-2" strokeWidth={ICON_STROKE} />
          </a>
        </div>
      </div>
    );
  }

  if (messageType === 'AUDIO') {
    return (
      <div className="p-2">
        <div className="flex items-center gap-3 rounded-lg bg-white border border-line p-2 min-w-[240px]">
          <div className="w-10 h-10 rounded-md bg-surface-raised flex items-center justify-center shrink-0">
            <Music className="w-5 h-5 text-ink-2" strokeWidth={ICON_STROKE} />
          </div>
          <audio src={src} controls className="flex-1 h-8" />
        </div>
      </div>
    );
  }

  if (messageType === 'STICKER') {
    return (
      <div className="p-2">
        {failed ? (
          <MediaUnavailable icon={<Smile className="w-6 h-6 text-ink-3 mx-auto" strokeWidth={ICON_STROKE} />} />
        ) : (
          <img
            src={src}
            alt="Stiker"
            className="w-28 h-28 object-contain block"
            onError={() => setFailed(true)}
          />
        )}
      </div>
    );
  }

  return null;
}

import type { MessageStatus as MessageStatusType } from '@/types';

interface MessageStatusProps {
  status?: MessageStatusType | null;
  isOnGradient?: boolean;
}

function MessageStatus({ status, isOnGradient = false }: MessageStatusProps) {
  const pendingTone = isOnGradient ? 'text-white/60' : 'text-ink-3';
  const readTone = isOnGradient ? 'text-white' : 'text-accent';
  switch (status) {
    case 'SENT':
    case 'SENDING':
      return <Check className={`w-4 h-4 ${pendingTone}`} strokeWidth={ICON_STROKE} />;
    case 'DELIVERED':
      return <CheckCheck className={`w-4 h-4 ${pendingTone}`} strokeWidth={ICON_STROKE} />;
    case 'READ':
      return <CheckCheck className={`w-4 h-4 ${readTone}`} strokeWidth={ICON_STROKE} />;
    case 'FAILED':
      return (
        <span className={clsx('text-[11px] font-medium text-red-600', isOnGradient && 'bg-white rounded px-1')}>
          Gagal terkirim
        </span>
      );
    default:
      return null;
  }
}
