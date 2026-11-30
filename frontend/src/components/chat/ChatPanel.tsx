import React, { useEffect, useRef, useState } from 'react';
import { MoreVertical, Tag, Star, ChevronLeft, CheckCircle, UserPlus, ChevronDown, MessageSquare, Info } from 'lucide-react';
import type { Agent, Conversation, Message } from '@/types';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import ManageLabelsModal from './ManageLabelsModal';
import ConfirmDialog from './ConfirmDialog';
import SendTemplateModal from './SendTemplateModal';
import CustomerInfoPanel from './customer-info/CustomerInfoPanel';
import ChannelIcon from '../common/ChannelIcon';
import Avatar from '../ui/Avatar';
import WaitingStamp from '../ui/WaitingStamp';
import { isAwaitingReply } from '@/lib/waiting';
import { useInfoPanelVisibility } from '@/hooks/useInfoPanelVisibility';

// Helper function to format date for separator
function formatDateSeparator(date: Date): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // Reset time to compare dates only
  today.setHours(0, 0, 0, 0);
  yesterday.setHours(0, 0, 0, 0);
  const messageDate = new Date(date);
  messageDate.setHours(0, 0, 0, 0);

  if (messageDate.getTime() === today.getTime()) {
    return 'Hari ini';
  } else if (messageDate.getTime() === yesterday.getTime()) {
    return 'Kemarin';
  } else {
    // Format: "Sel, 10 Feb" or with year if different year
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    };

    if (messageDate.getFullYear() !== today.getFullYear()) {
      options.year = 'numeric';
    }

    return messageDate.toLocaleDateString('id-ID', options);
  }
}

// Helper function to check if two dates are same day
function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

// DateSeparator component
function DateSeparator({ date }: { date: string }) {
  return (
    <div className="flex items-center justify-center my-4">
      <span className="bg-surface-raised border border-line rounded-md px-2 py-0.5 text-xs text-ink-3">{date}</span>
    </div>
  );
}

const CUSTOMER_SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

const SECONDARY_BUTTON =
  'h-9 px-3 rounded-lg bg-white border border-line text-ink text-sm font-medium flex items-center gap-2 hover:bg-surface-raised transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed';
const PRIMARY_BUTTON =
  'h-9 px-3 rounded-lg bg-accent-strong bg-grad-button text-white text-sm font-medium flex items-center gap-2 hover:bg-saas-800 transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed';
const ICON_STROKE = 1.5;

interface ChatPanelProps {
  conversation: Conversation | null;
  messages: Message[];
  loading?: boolean;
  hasMoreMessages?: boolean;
  loadingMoreMessages?: boolean;
  onLoadMoreMessages?: () => void;
  onSendMessage: (text: string, file?: File, quotedMessageId?: string) => void;
  onTypingStart: () => void;
  onTypingStop: () => void;
  onResolveConversation?: () => void;
  onConversationUpdate?: () => void;
  onAssignToMe?: () => void | Promise<void>;
  onSendCsat?: () => Promise<void>;
  typingIndicator?: { agentName: string } | null;
  onBack?: () => void;
  agent?: Agent;
}

export default function ChatPanel({
  conversation,
  messages,
  loading,
  hasMoreMessages,
  loadingMoreMessages,
  onLoadMoreMessages,
  onSendMessage,
  onTypingStart,
  onTypingStop,
  onResolveConversation,
  onConversationUpdate,
  onAssignToMe,
  onSendCsat,
  typingIndicator,
  onBack,
  agent,
}: ChatPanelProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const isPrependingRef = useRef(false);
  const prevScrollHeightRef = useRef(0);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showLabelsModal, setShowLabelsModal] = useState(false);
  // Open by default on wide screens; stays open across conversation switches.
  const infoPanel = useInfoPanelVisibility();
  const [showSendTemplateModal, setShowSendTemplateModal] = useState(false);
  const [sendingCsat, setSendingCsat] = useState(false);
  const [showCsatConfirm, setShowCsatConfirm] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleAssignToMeClick = async () => {
    if (!onAssignToMe || assigning) return;
    setAssigning(true);
    try {
      await onAssignToMe();
    } finally {
      setAssigning(false);
    }
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  const handleLoadMoreMessages = () => {
    if (!onLoadMoreMessages || loadingMoreMessages || !hasMoreMessages) return;
    const container = messagesContainerRef.current;
    if (container) prevScrollHeightRef.current = container.scrollHeight;
    isPrependingRef.current = true;
    onLoadMoreMessages();
  };

  useEffect(() => {
    // Loading older history prepends messages above what's visible — restore
    // the scroll offset so the content the user was reading doesn't jump.
    if (isPrependingRef.current) {
      isPrependingRef.current = false;
      const container = messagesContainerRef.current;
      if (container) {
        container.scrollTop = container.scrollHeight - prevScrollHeightRef.current;
      }
      return;
    }
    // Jump instantly once the message list actually finishes rendering
    // (right after `loading` flips to false) so opening a conversation
    // always lands on the latest message, not wherever it happened to render.
    if (!loading) scrollToBottom('auto');
  }, [messages, loading]);

  useEffect(() => {
    if (!onLoadMoreMessages || !hasMoreMessages) return;
    const sentinel = topSentinelRef.current;
    const root = messagesContainerRef.current;
    if (!sentinel || !root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) handleLoadMoreMessages();
      },
      { root, rootMargin: '150px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [onLoadMoreMessages, hasMoreMessages, loadingMoreMessages, conversation?.id]);

  useEffect(() => {
    setReplyingTo(null);
  }, [conversation?.id]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMenu]);

  const handleScroll = () => {
    if (messagesContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
      const isScrolledUp = scrollHeight - scrollTop - clientHeight > 100;
      setShowScrollButton(isScrolledUp);
    }
  };

  if (!conversation) {
    return (
      <div className="flex-1 flex items-center justify-center bg-surface-page">
        <div className="text-center px-6">
          <MessageSquare className="w-8 h-8 text-ink-3 mx-auto mb-4" strokeWidth={ICON_STROKE} />
          <p className="text-ink text-base font-medium mb-1">Pilih percakapan</p>
          <p className="text-ink-3 text-sm">Percakapan yang dipilih dari daftar akan tampil di sini</p>
        </div>
      </div>
    );
  }

  const contactName = conversation.contact.name || conversation.contact.phoneNumber;
  // With the info panel beside the chat, header buttons go icon-only until there's room for their text.
  const buttonLabelClass = infoPanel.isOpen ? 'hidden min-[1500px]:inline' : 'hidden sm:inline';
  const resolveIconClass = infoPanel.isOpen ? 'w-4 h-4 min-[1500px]:hidden' : 'w-4 h-4 sm:hidden';
  const showPhone = Boolean(conversation.contact.name);

  const lastInboundMessage = [...messages].reverse().find(m => m.direction === 'INBOUND');
  const isWindowExpired = lastInboundMessage
    ? Date.now() - new Date(lastInboundMessage.timestamp).getTime() > CUSTOMER_SERVICE_WINDOW_MS
    : messages.length > 0;

  return (
    <div className="relative flex-1 min-w-0 flex h-full">
      <div className="relative flex-1 min-w-0 flex flex-col h-full bg-surface-page">
        {/* Header */}
        <div className="bg-white border-b border-line px-3 md:px-6 min-h-16 py-3 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                onClick={onBack}
                className="md:hidden w-9 h-9 -ml-1 flex items-center justify-center text-ink-2 hover:bg-surface-raised rounded-lg transition-colors duration-150 flex-shrink-0"
                aria-label="Kembali ke daftar percakapan"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={ICON_STROKE} />
              </button>
            )}
            <button
              type="button"
              onClick={infoPanel.open}
              className="relative flex-shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              aria-label="Lihat info pelanggan"
            >
              <Avatar name={contactName} size="md" />
              <div className="absolute -bottom-1 -right-1">
                <ChannelIcon channel={conversation.contact.channel} className="w-4 h-4" />
              </div>
            </button>
            <div className="flex flex-col justify-center min-w-0">
              <button
                type="button"
                onClick={infoPanel.open}
                className="text-left text-base font-medium text-ink leading-6 truncate hover:underline underline-offset-2"
                title="Lihat info pelanggan"
              >
                {contactName}
              </button>
              <div className="flex items-center gap-2 min-w-0">
                {showPhone && (
                  <p className="font-mono text-xs text-ink-3 leading-4 truncate tnum">{conversation.contact.phoneNumber}</p>
                )}
                {isAwaitingReply(conversation) && <WaitingStamp since={conversation.lastMessageAt} />}
              </div>
              {/* Labels */}
              {conversation.contact.labels && conversation.contact.labels.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {conversation.contact.labels.map((label) => (
                    <span
                      key={label.id}
                      className="inline-flex items-center gap-1 h-5 px-1.5 rounded bg-surface-raised border border-line text-[11px] text-ink-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: label.color }} />
                      {label.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {onAssignToMe && agent && conversation.assignedAgentId !== agent.id && (
              <button
                onClick={() => void handleAssignToMeClick()}
                disabled={assigning}
                className={SECONDARY_BUTTON}
                aria-label="Ambil alih"
                title="Ambil alih"
              >
                <UserPlus className="w-4 h-4 text-ink-2" strokeWidth={ICON_STROKE} />
                <span className={buttonLabelClass}>{assigning ? 'Mengambil alih' : 'Ambil alih'}</span>
              </button>
            )}
            {onSendCsat && (
              <button
                onClick={() => setShowCsatConfirm(true)}
                disabled={sendingCsat || isWindowExpired}
                title={isWindowExpired ? 'Jendela layanan pelanggan sudah lewat 24 jam, pesan baru tidak bisa dikirim' : 'Kirim penilaian'}
                className={SECONDARY_BUTTON}
                aria-label="Kirim penilaian"
              >
                <Star className="w-4 h-4 text-ink-2" strokeWidth={ICON_STROKE} />
                <span className={buttonLabelClass}>{sendingCsat ? 'Mengirim' : 'Kirim penilaian'}</span>
              </button>
            )}
            {conversation.status === 'OPEN' && onResolveConversation && (
              <button onClick={onResolveConversation} className={PRIMARY_BUTTON} aria-label="Selesaikan" title="Selesaikan">
                <CheckCircle className={resolveIconClass} strokeWidth={ICON_STROKE} />
                <span className={buttonLabelClass}>Selesaikan</span>
              </button>
            )}
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="w-9 h-9 flex items-center justify-center text-ink-2 hover:bg-surface-raised rounded-lg transition-colors duration-150"
                aria-label="Menu lainnya"
              >
                <MoreVertical className="w-5 h-5" strokeWidth={ICON_STROKE} />
              </button>

              {/* Dropdown Menu */}
              {showMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-float border border-line p-1 z-50">
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      infoPanel.open();
                    }}
                    className="w-full flex items-center gap-2 h-9 px-3 rounded-lg hover:bg-surface-raised transition-colors duration-150 text-left text-sm text-ink"
                  >
                    <Info className="w-4 h-4 text-ink-3" strokeWidth={ICON_STROKE} />
                    <span>Info pelanggan</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      setShowLabelsModal(true);
                    }}
                    className="w-full flex items-center gap-2 h-9 px-3 rounded-lg hover:bg-surface-raised transition-colors duration-150 text-left text-sm text-ink"
                  >
                    <Tag className="w-4 h-4 text-ink-3" strokeWidth={ICON_STROKE} />
                    <span>Kelola label</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Messages Area */}
        <div
          ref={messagesContainerRef}
          onScroll={handleScroll}
          className="flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6"
        >
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="animate-spin rounded-full h-6 w-6 border-2 border-accent border-t-transparent mx-auto mb-3"></div>
                <p className="text-sm text-ink-3">Memuat pesan</p>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-ink-3">Belum ada pesan</p>
            </div>
          ) : (
            <>
              {hasMoreMessages && <div ref={topSentinelRef} className="h-1" />}
              {loadingMoreMessages && (
                <div className="py-3 flex justify-center">
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-accent border-t-transparent"></div>
                </div>
              )}
              {messages.map((message, index) => {
                // Check if we need to show date separator
                let showDateSeparator = false;
                if (index === 0) {
                  // Always show separator for first message
                  showDateSeparator = true;
                } else {
                  // Show separator if date is different from previous message
                  const currentDate = new Date(message.timestamp);
                  const previousDate = new Date(messages[index - 1].timestamp);
                  showDateSeparator = !isSameDay(currentDate, previousDate);
                }

                return (
                  <React.Fragment key={message.id}>
                    {showDateSeparator && (
                      <DateSeparator date={formatDateSeparator(new Date(message.timestamp))} />
                    )}
                    <MessageBubble message={message} onReply={setReplyingTo} />
                  </React.Fragment>
                );
              })}
              {typingIndicator && (
                <div className="mb-2">
                  <span className="inline-block bg-white border border-line rounded-xl px-3 py-2 text-sm text-ink-3">
                    {typingIndicator.agentName} sedang mengetik
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Scroll to bottom button */}
        {showScrollButton && (
          <button
            onClick={() => scrollToBottom()}
            aria-label="Ke pesan terbaru"
            className="absolute bottom-28 right-6 w-9 h-9 rounded-full bg-white border border-line shadow-float text-ink-2 flex items-center justify-center hover:bg-surface-raised transition-colors duration-150 ease-out"
          >
            <ChevronDown className="w-5 h-5" strokeWidth={ICON_STROKE} />
          </button>
        )}

        {/* Message Input */}
        {isWindowExpired && conversation.status !== 'RESOLVED' ? (
          <div className="px-4 md:px-6 py-3 bg-white border-t border-line flex items-center justify-between gap-4">
            <p className="text-sm text-ink-2">
              <a
                href="https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages#customer-service-window"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-strong underline underline-offset-2"
              >
                Jendela layanan pelanggan
              </a>{' '}
              sudah lewat 24 jam. Kirim broadcast untuk memulai percakapan lagi.
            </p>
            <button onClick={() => setShowSendTemplateModal(true)} className={`shrink-0 ${PRIMARY_BUTTON}`}>
              Kirim broadcast
            </button>
          </div>
        ) : (
          <MessageInput
            onSendMessage={onSendMessage}
            onTypingStart={onTypingStart}
            onTypingStop={onTypingStop}
            disabled={conversation.status === 'RESOLVED'}
            replyingTo={replyingTo}
            onCancelReply={() => setReplyingTo(null)}
          />
        )}

        {/* Manage Labels Modal */}
        <ManageLabelsModal
          contact={conversation.contact}
          isOpen={showLabelsModal}
          onClose={() => setShowLabelsModal(false)}
          onLabelsUpdated={() => {
            if (onConversationUpdate) {
              onConversationUpdate();
            }
          }}
        />

        {/* Send Template Modal (for expired customer service window) */}
        <SendTemplateModal
          contact={conversation.contact}
          isOpen={showSendTemplateModal}
          onClose={() => setShowSendTemplateModal(false)}
          onSent={() => {
            if (onConversationUpdate) {
              onConversationUpdate();
            }
          }}
        />

        {/* Send CSAT link confirmation */}
        <ConfirmDialog
          isOpen={showCsatConfirm}
          title="Kirim penilaian"
          message="Kirim link penilaian ke pelanggan ini?"
          confirmText="Kirim"
          onCancel={() => setShowCsatConfirm(false)}
          onConfirm={async () => {
            setShowCsatConfirm(false);
            if (!onSendCsat) return;
            setSendingCsat(true);
            try {
              await onSendCsat();
            } finally {
              setSendingCsat(false);
            }
          }}
        />
      </div>

      {infoPanel.isOpen && (
        <CustomerInfoPanel
          conversation={conversation}
          onClose={infoPanel.close}
          onManageLabels={() => setShowLabelsModal(true)}
        />
      )}
    </div>
  );
}
