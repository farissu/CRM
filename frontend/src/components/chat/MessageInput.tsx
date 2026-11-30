import React, { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, X, Image, FileText, Video, Music, MessageSquareText, Reply, Smile } from 'lucide-react';
import type { QuickReply, Message } from '@/types';
import { quickReplyApi } from '@/lib/api';
import { EMOJI_PICKER_GROUPS } from '@/lib/emojiData';

const TEXTAREA_MIN_HEIGHT = 40;
const TEXTAREA_MAX_HEIGHT = 120;
const ICON_STROKE = 1.5;
const TOOL_BUTTON =
  'w-10 h-10 flex items-center justify-center rounded-lg text-ink-3 hover:bg-surface-raised hover:text-ink transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0';
const POPOVER = 'absolute z-20 bottom-full left-0 mb-2 w-72 max-h-72 overflow-y-auto bg-white border border-line rounded-xl shadow-float';

const MEDIA_LABELS: Record<string, string> = {
  IMAGE: 'Foto',
  VIDEO: 'Video',
  DOCUMENT: 'Dokumen',
  AUDIO: 'Audio',
  STICKER: 'Stiker',
};

interface MessageInputProps {
  onSendMessage: (text: string, file?: File, quotedMessageId?: string) => void;
  onTypingStart: () => void;
  onTypingStop: () => void;
  disabled?: boolean;
  replyingTo?: Message | null;
  onCancelReply?: () => void;
}

export default function MessageInput({
  onSendMessage,
  onTypingStart,
  onTypingStop,
  disabled,
  replyingTo,
  onCancelReply,
}: MessageInputProps) {
  const [message, setMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [showQuickReplyPicker, setShowQuickReplyPicker] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    quickReplyApi.getQuickReplies({ active: true })
      .then(res => setQuickReplies(res.quickReplies))
      .catch(() => {});
  }, []);

  // Resize the textarea whenever the message content changes — covers direct
  // typing/pasting as well as programmatic sets (quick reply, emoji insert)
  // that don't fire a native `input` event.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, TEXTAREA_MAX_HEIGHT)}px`;
  }, [message]);

  const handleSelectQuickReply = (quickReply: QuickReply) => {
    setMessage(quickReply.text);
    setShowQuickReplyPicker(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleInsertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? message.length;
    const end = textarea?.selectionEnd ?? message.length;
    const next = message.slice(0, start) + emoji + message.slice(end);
    setMessage(next);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  const handleMessageChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setMessage(value);

    // Handle typing indicator
    if (value.length > 0 && !isTyping) {
      setIsTyping(true);
      onTypingStart();
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      onTypingStop();
    }, 1000);
  };

  const handleSend = () => {
    if ((message.trim() || selectedFile) && !disabled) {
      onSendMessage(message.trim(), selectedFile ?? undefined, replyingTo?.id);

      setMessage('');
      setSelectedFile(null);
      setFilePreview(null);
      onCancelReply?.();

      // Reset textarea height to minimum
      if (textareaRef.current) {
        textareaRef.current.style.height = `${TEXTAREA_MIN_HEIGHT}px`;
      }

      // Stop typing indicator
      if (isTyping) {
        setIsTyping(false);
        onTypingStop();
      }

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      
      // Create preview for images
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setFilePreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setFilePreview(null);
      }
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFilePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getFileIcon = (file: File) => {
    const props = { className: 'w-5 h-5', strokeWidth: ICON_STROKE };
    if (file.type.startsWith('image/')) return <Image {...props} />;
    if (file.type.startsWith('video/')) return <Video {...props} />;
    if (file.type.startsWith('audio/')) return <Music {...props} />;
    return <FileText {...props} />;
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (replyingTo) textareaRef.current?.focus();
  }, [replyingTo]);

  return (
    <div className="bg-white border-t border-line px-3 md:px-6 py-3 flex-shrink-0">
      {/* Reply banner */}
      {replyingTo && (
        <div className="mb-2 flex items-center gap-3 rounded-lg border-l-2 border-accent bg-surface-raised pl-3 pr-1 py-1">
          <Reply className="w-4 h-4 text-ink-3 shrink-0" strokeWidth={ICON_STROKE} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-accent-strong">
              Membalas {replyingTo.direction === 'OUTBOUND' ? (replyingTo.sender?.name || 'Anda') : 'pelanggan'}
            </p>
            <p className="text-xs text-ink-2 truncate inline-flex items-center gap-1 max-w-full">
              {replyingTo.text || replyingTo.caption || (
                <>
                  <Paperclip className="w-3.5 h-3.5 text-ink-3 shrink-0" strokeWidth={ICON_STROKE} />
                  {MEDIA_LABELS[replyingTo.messageType] ?? replyingTo.messageType.toLowerCase()}
                </>
              )}
            </p>
          </div>
          <button
            onClick={onCancelReply}
            className="w-8 h-8 flex items-center justify-center hover:bg-white rounded-md transition-colors duration-150 shrink-0"
            aria-label="Batal membalas"
          >
            <X className="w-4 h-4 text-ink-2" strokeWidth={ICON_STROKE} />
          </button>
        </div>
      )}

      {/* File Preview */}
      {selectedFile && (
        <div className="mb-2 p-2 bg-surface-raised rounded-xl border border-line">
          <div className="flex items-center gap-3">
            {filePreview ? (
              <img
                src={filePreview}
                alt="Pratinjau"
                className="w-12 h-12 object-cover rounded-lg"
              />
            ) : (
              <div className="w-12 h-12 bg-white border border-line rounded-lg flex items-center justify-center text-ink-2">
                {getFileIcon(selectedFile)}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-ink truncate">{selectedFile.name}</p>
              <p className="font-mono text-[11px] text-ink-3 tnum">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <button
              onClick={handleRemoveFile}
              className="w-8 h-8 flex items-center justify-center hover:bg-white rounded-md transition-colors duration-150"
              aria-label="Hapus lampiran"
            >
              <X className="w-4 h-4 text-ink-2" strokeWidth={ICON_STROKE} />
            </button>
          </div>
        </div>
      )}

      <div className="flex items-end gap-1">
        {/* Attach Button */}
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          className={TOOL_BUTTON}
          aria-label="Lampirkan file"
          title="Lampirkan"
        >
          <Paperclip className="w-5 h-5" strokeWidth={ICON_STROKE} />
        </button>

        <div className="relative">
          <button
            onClick={() => setShowEmojiPicker(v => !v)}
            disabled={disabled}
            className={TOOL_BUTTON}
            aria-label="Sisipkan emoji"
            title="Emoji"
          >
            <Smile className="w-5 h-5" strokeWidth={ICON_STROKE} />
          </button>

          {showEmojiPicker && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowEmojiPicker(false)} />
              <div className={`${POPOVER} p-2`}>
                {EMOJI_PICKER_GROUPS.map(group => (
                  <div key={group.label} className="mb-2 last:mb-0">
                    <p className="text-xs text-ink-3 px-1 mb-1">{group.label}</p>
                    <div className="grid grid-cols-8 gap-1">
                      {group.emojis.map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleInsertEmoji(emoji)}
                          className="h-8 text-xl hover:bg-surface-raised rounded-md transition-colors duration-150"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => setShowQuickReplyPicker(v => !v)}
            disabled={disabled}
            className={TOOL_BUTTON}
            aria-label="Balasan cepat"
            title="Balasan cepat"
          >
            <MessageSquareText className="w-5 h-5" strokeWidth={ICON_STROKE} />
          </button>

          {showQuickReplyPicker && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowQuickReplyPicker(false)} />
              <div className={`${POPOVER} p-1`}>
                {quickReplies.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-ink-3">Belum ada balasan cepat yang aktif</p>
                ) : (
                  quickReplies.map(quickReply => (
                    <button
                      key={quickReply.id}
                      type="button"
                      onClick={() => handleSelectQuickReply(quickReply)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-raised transition-colors duration-150"
                    >
                      <p className="text-sm font-medium text-ink">{quickReply.title}</p>
                      <p className="text-xs text-ink-3 truncate">{quickReply.text}</p>
                    </button>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        <textarea
          ref={textareaRef}
          value={message}
          onChange={handleMessageChange}
          onKeyPress={handleKeyPress}
          placeholder={selectedFile ? 'Tambahkan keterangan' : 'Tulis pesan'}
          disabled={disabled}
          rows={1}
          className="flex-1 min-w-0 ml-1 resize-none bg-surface-raised border border-transparent rounded-xl px-3 py-[9px] text-sm leading-5 text-ink placeholder:text-ink-3 focus:outline-none focus:bg-white focus:border-accent/40 disabled:cursor-not-allowed disabled:opacity-60 transition-colors duration-150 ease-out"
          style={{ minHeight: `${TEXTAREA_MIN_HEIGHT}px`, maxHeight: `${TEXTAREA_MAX_HEIGHT}px` }}
        />
        <button
          onClick={handleSend}
          disabled={(!message.trim() && !selectedFile) || disabled}
          className="w-10 h-10 ml-1 flex items-center justify-center rounded-xl bg-accent-strong bg-grad-button text-white hover:bg-saas-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 ease-out flex-shrink-0"
          aria-label="Kirim pesan"
        >
          <Send className="w-4 h-4" strokeWidth={ICON_STROKE} />
        </button>
      </div>
    </div>
  );
}
