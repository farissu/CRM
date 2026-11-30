import React, { useState, useEffect } from 'react';
import { Plus, X, Pencil, MessageSquareText, Trash2 } from 'lucide-react';
import type { QuickReply } from '@/types';
import { quickReplyApi } from '@/lib/api';
import ConfirmDialog from '../../chat/ConfirmDialog';
import Switch from '../Switch';
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD,
  CARD_TITLE,
  ICON,
  ICON_BUTTON,
  ICON_BUTTON_DANGER,
  ICON_STROKE,
  INPUT,
  LABEL,
  NOTICE_ERROR,
  SECTION_DESCRIPTION,
  SECTION_TITLE,
  TEXTAREA,
} from '../formStyles';

interface QuickReplyFormState {
  id: string | null;
  title: string;
  text: string;
  isActive: boolean;
}

const EMPTY_FORM: QuickReplyFormState = { id: null, title: '', text: '', isActive: true };

export default function QuickReplyTab() {
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [form, setForm] = useState<QuickReplyFormState>(EMPTY_FORM);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickReplyToDelete, setQuickReplyToDelete] = useState<QuickReply | null>(null);

  useEffect(() => {
    void loadQuickReplies();
  }, []);

  const loadQuickReplies = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await quickReplyApi.getQuickReplies();
      setQuickReplies(response.quickReplies);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat balasan cepat');
    } finally {
      setLoading(false);
    }
  };

  const getErrorMessage = (err: unknown, fallback: string): string =>
    (err as { response?: { data?: { error?: string } } }).response?.data?.error ?? (err instanceof Error ? err.message : fallback);

  const handleSave = async () => {
    if (!form.title.trim() || !form.text.trim()) return;
    try {
      setLoading(true);
      setError(null);
      if (form.id) {
        const response = await quickReplyApi.updateQuickReply(form.id, {
          title: form.title.trim(),
          text: form.text.trim(),
          isActive: form.isActive,
        });
        setQuickReplies(prev => prev.map(qr => qr.id === form.id ? response.quickReply : qr));
      } else {
        const response = await quickReplyApi.createQuickReply({
          title: form.title.trim(),
          text: form.text.trim(),
          isActive: form.isActive,
        });
        setQuickReplies(prev => [...prev, response.quickReply]);
      }
      setForm(EMPTY_FORM);
      setIsEditing(false);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal menyimpan balasan cepat'));
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (quickReply: QuickReply) => {
    try {
      setError(null);
      const response = await quickReplyApi.updateQuickReply(quickReply.id, { isActive: !quickReply.isActive });
      setQuickReplies(prev => prev.map(qr => qr.id === quickReply.id ? response.quickReply : qr));
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal memperbarui status'));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setLoading(true);
      setError(null);
      await quickReplyApi.deleteQuickReply(id);
      setQuickReplies(prev => prev.filter(qr => qr.id !== id));
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal menghapus balasan cepat'));
    } finally {
      setLoading(false);
      setQuickReplyToDelete(null);
    }
  };

  const startEdit = (quickReply: QuickReply) => {
    setForm({ id: quickReply.id, title: quickReply.title, text: quickReply.text, isActive: quickReply.isActive });
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setForm(EMPTY_FORM);
    setIsEditing(false);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className={SECTION_TITLE}>Balasan cepat</h2>
          <p className={SECTION_DESCRIPTION}>Pesan siap pakai yang bisa dipilih saat membalas percakapan</p>
        </div>
        {!isEditing && (
          <button type="button" onClick={() => { setForm(EMPTY_FORM); setIsEditing(true); }} className={BUTTON_PRIMARY}>
            <Plus className={ICON} strokeWidth={ICON_STROKE} />
            Tambah balasan
          </button>
        )}
      </div>

      {error && (
        <div className={NOTICE_ERROR}>
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className={ICON_BUTTON} aria-label="Tutup">
            <X className={ICON} strokeWidth={ICON_STROKE} />
          </button>
        </div>
      )}

      {isEditing && (
        <section className={CARD}>
          <h3 className={`${CARD_TITLE} mb-4`}>{form.id ? 'Ubah balasan cepat' : 'Balasan cepat baru'}</h3>
          <div className="space-y-4">
            <div>
              <label htmlFor="quick-reply-title" className={LABEL}>Judul</label>
              <input
                id="quick-reply-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="Salam pembuka, Info rekening"
                className={INPUT}
                autoFocus
              />
              <p className="text-xs text-ink-3 mt-1.5">Tampil di tombol pilihan balasan cepat</p>
            </div>
            <div>
              <label htmlFor="quick-reply-text" className={LABEL}>Isi pesan</label>
              <textarea
                id="quick-reply-text"
                value={form.text}
                onChange={(e) => setForm(p => ({ ...p, text: e.target.value }))}
                placeholder="Pesan yang dimasukkan ke kolom chat"
                rows={4}
                className={TEXTAREA}
              />
            </div>
            <Switch
              checked={form.isActive}
              onChange={(isActive) => setForm(p => ({ ...p, isActive }))}
              label="Aktif"
              isLabelVisible
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={cancelEdit} className={BUTTON_SECONDARY}>Batal</button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!form.title.trim() || !form.text.trim() || loading}
                className={BUTTON_PRIMARY}
              >
                {loading ? 'Menyimpan…' : form.id ? 'Simpan perubahan' : 'Buat balasan'}
              </button>
            </div>
          </div>
        </section>
      )}

      {quickReplies.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-dashed border-line">
          <MessageSquareText className="w-6 h-6 text-ink-3 mx-auto mb-3" strokeWidth={ICON_STROKE} />
          <p className="text-sm font-medium text-ink">Belum ada balasan cepat</p>
          <p className="text-sm text-ink-3 mt-1">Buat balasan cepat pertama untuk membalas lebih cepat</p>
        </div>
      ) : (
        <ul className="bg-white rounded-xl border border-line divide-y divide-line">
          {quickReplies.map((quickReply) => (
            <li key={quickReply.id} className="flex items-start gap-4 px-4 py-3">
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium truncate ${quickReply.isActive ? 'text-ink' : 'text-ink-3'}`}>{quickReply.title}</p>
                <p className="text-sm text-ink-3 line-clamp-2 mt-0.5">{quickReply.text}</p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <div className="pr-2" title={quickReply.isActive ? 'Aktif' : 'Nonaktif'}>
                  <Switch
                    checked={quickReply.isActive}
                    onChange={() => void handleToggleActive(quickReply)}
                    label={`Aktifkan ${quickReply.title}`}
                  />
                </div>
                <button type="button" onClick={() => startEdit(quickReply)} className={ICON_BUTTON} aria-label="Ubah balasan cepat" title="Ubah">
                  <Pencil className={ICON} strokeWidth={ICON_STROKE} />
                </button>
                <button
                  type="button"
                  onClick={() => setQuickReplyToDelete(quickReply)}
                  className={ICON_BUTTON_DANGER}
                  aria-label="Hapus balasan cepat"
                  title="Hapus"
                >
                  <Trash2 className={ICON} strokeWidth={ICON_STROKE} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        isOpen={quickReplyToDelete !== null}
        title="Hapus balasan cepat"
        message={`Hapus balasan cepat "${quickReplyToDelete?.title}"? Tindakan ini tidak bisa dibatalkan.`}
        confirmText="Hapus"
        cancelText="Batal"
        onConfirm={() => quickReplyToDelete && void handleDelete(quickReplyToDelete.id)}
        onCancel={() => setQuickReplyToDelete(null)}
      />
    </div>
  );
}
